import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildAutoReferenceComment,
  createBiomechanicalTitanReference,
  createCircularCushionLoungeInteriorReference,
  createDefaultCinematicEffectsConfig,
  createDesertModularStationArchReference,
  createDesertSettlementArchReference,
  createHumanoidRobotExtraReference,
  createMechanicalShaftOculusInteriorReference,
  createNomadOutpostArchReference,
  createRidgeRelayPodArchReference,
  createRobotHandSettlementArchReference,
  createSemicircularCraneHangarInteriorReference,
  createSkullCavernSanctuaryInteriorReference,
  createSkullCityArchReference,
  createSuspendedMegablockArchReference,
  createTentedNomadBazaarInteriorReference,
  createWheelMonolithFortressArchReference,
  resolveAdaptivePromptConfig,
} from '../src/data/catalogs';
import {
  AMBIANCE_DIRECTOR_TEMPLATE,
  buildAmbianceTemplatePromptSpec,
  resolveAmbianceReferencePolicy,
} from '../src/data/ambianceTemplate';
import {
  applySonyProductNameToTechVehicleVisualDna,
  applyTechVehicleHeroToFollowupScenes,
  applyTechVehicleMasterTemplateToProject,
  buildTechVehicleTemplatePromptSpec,
  getTechVehicleTemplate,
  isTechVehicleHeroReference,
  migrateMotoScene6BrakeToRearShock,
  resetTechVehicleProjectFromScratch,
  resolveTechVehicleSonyProductName,
  syncTechVehicleStoryboardContinuity,
  TECH_VEHICLE_DIRECTOR_TEMPLATE,
} from '../src/data/techVehicleTemplate';
import {
  addTechVehicleReference,
  applyTechVehicleFusionProfileToProject,
  applyTechVehicleStudioConfig,
  applyTechVehicleVariationConfig,
  getExtendedTechVehicleTemplate,
  getTechVehicleLibraryReferences,
  getTechVehicleSlotReferences,
  removeTechVehicleReference,
  replaceTechVehicleSlotReference,
  rollRandomTechVehicleConcept,
  selectActiveTechVehicleReference,
} from '../src/data/techVehicleStudioEngine';
import {
  applyMoonAmbianceTemplate,
  createAmbianceMasterTemplateScenes,
  createAmbianceReferenceSceneZero,
  createBlankProject,
  createNewScene,
  createStarterDemoProject,
  createTechVehicleMasterTemplateScenes,
  ensureAmbianceSceneZero,
  isMoonProjectCandidate,
  renumberProjectScenes,
} from '../src/data/seedProject';
import {
  filterProjectsByApp,
  getProjectAppId,
  STUDIO_APPS,
} from '../src/data/studioApps';
import {
  buildContextualAnimationPrompt,
  runAdaptivePromptEngine,
} from '../src/services/adaptivePromptEngine';
import { sanitizeImportedProjectReferenceControls } from '../src/services/backupService';
import {
  applyAllContinuityQuickFixes,
  applyContinuityQuickFix,
  buildChecklistCriteriaFromReport,
  evaluateProjectVisualContinuity,
  evaluateSceneVisualContinuity,
} from '../src/services/continuityChecker';
import { applyDirectorBatchEditToProject } from '../src/services/directorBatchEdit';
import {
  MASTER_WORLD_16_9_FRAMING,
  REFERENCE_STUDIO_FRAMING_PRESETS,
  resolveReferenceDirectiveForStudio,
} from '../src/services/directorReferenceHandoff';
import {
  autoFillReferenceFromProject,
  buildReferenceVariationDirective,
  compileLocalReferenceEditPrompt,
  compileLocalReferencePrompt,
  createDefaultReferenceAspectControls,
  normalizeBriefToEnglish,
} from '../src/services/referencePromptCompiler';
import {
  buildProjectAiContext,
  buildReferencePromptProjectContext,
} from '../src/services/geminiClient';
import {
  SEO_PLATFORM_GUIDELINES,
  buildReadyToPasteDescription,
  evaluateSeoPackageCompliance,
  formatFullSeoCopyText,
  parseHashtagInput,
  resolveEffectiveSeoFormat,
} from '../src/services/seoIntelligence';
import { applyGeneratedSceneBlueprint } from '../src/services/sceneRegeneration';
import {
  migrateSilentCivilizationProjectName,
  migrateSilentCovenantMetalCover,
} from '../src/services/storage';
import type { Project, Scene } from '../src/types/project';

test('Phase 2 #1: Newly created scenes default to Reference First and concise animation prompts', () => {
  const scene = createNewScene(1);
  assert.equal(scene.adaptivePrompt?.promptMode, 'reference_first');
  assert.equal(scene.animation.promptStyle, 'concise');
});

test('Phase 2 #2: Legacy scenes without adaptivePrompt or promptStyle preserve backward-compatible defaults', () => {
  const project = createBlankProject('Legacy Compat');
  const legacyScene: Scene = {
    ...project.scenes[0],
    adaptivePrompt: undefined,
    animation: {
      ...project.scenes[0].animation,
      promptStyle: undefined,
    },
  };

  assert.equal(resolveAdaptivePromptConfig(legacyScene).promptMode, 'balanced');
  const animRes = buildContextualAnimationPrompt(project, legacyScene);
  assert.match(animRes.prompt, /GOOGLE FLOW \/ VEO — ANIMATION DIRECTION/);
  assert.match(animRes.prompt, /MOTION PRIORITY LOCK:/);
});

test('Phase 2 #3: Concise animation prompt is compact, natural-language, and anchors on approved keyframe', () => {
  const project = createBlankProject('Rust & Soul Test');
  const scene: Scene = {
    ...createNewScene(2),
    name: 'Balcony Rain Watch',
    status: 'approved',
    charactersInvolved: 'Weathered slender humanoid robot standing on a wet iron balcony',
    subjectAction: 'Standing completely still looking over the rain-slicked alleys',
    locationAndEnvironment: 'Rainy teal cyberpunk alley with glowing warm paper lanterns',
    animation: {
      ...createNewScene(2).animation,
      promptStyle: 'concise',
      cameraMovement: 'dolly_out',
      cameraNotes: 'Keep horizon strictly level',
      intensity: 'subtle',
      durationSeconds: 5,
      environmentalMovement: 'Steady rainfall dripping off rusted railings and soft rising mist',
      motionRestrictions: 'No overlaid text, no camera shake',
    },
  };

  const concise = buildContextualAnimationPrompt(project, scene);
  const detailed = buildContextualAnimationPrompt(project, {
    ...scene,
    animation: { ...scene.animation, promptStyle: 'detailed' },
  });

  // Concise prompt should be drastically shorter and free of ALL-CAPS bureaucratic headers
  assert.ok(
    concise.prompt.length < 1100,
    `Expected concise animation prompt < 1100 chars, got ${concise.prompt.length}:\n${concise.prompt}`
  );
  assert.ok(concise.prompt.length < detailed.prompt.length * 0.55);
  assert.doesNotMatch(concise.prompt, /GOOGLE FLOW \/ VEO — ANIMATION DIRECTION/);
  assert.doesNotMatch(concise.prompt, /MOTION PRIORITY LOCK:/);

  // Must anchor on approved keyframe, camera dolly-out, level horizon, and rain
  assert.match(concise.prompt, /approved starting keyframe/i);
  assert.match(concise.prompt, /backward dolly-out/i);
  assert.match(concise.prompt, /horizon/i);
  assert.match(concise.prompt, /Steady rainfall/i);
  assert.match(concise.prompt, /robotic head unit|chassis proportions/i);
});

test('Phase 2 #4: Concise animation prompt stays strictly character-free on environment scenes', () => {
  const project = createBlankProject('Empty Temple');
  const scene: Scene = {
    ...createNewScene(1),
    name: 'Desert Courtyard',
    charactersInvolved: 'None',
    locationAndEnvironment: 'Sunlit sandstone courtyard with drifting desert dust',
    subjectAction: '',
    animation: {
      ...createNewScene(1).animation,
      promptStyle: 'concise',
      cameraMovement: 'static',
      environmentalMovement: 'Gentle drifting dust motes and subtle shifting cloud shadows',
      preventSpontaneousObjects: true,
    },
  };

  const res = buildContextualAnimationPrompt(project, scene);
  assert.doesNotMatch(res.prompt, /\b(extra limbs|facial|wardrobe|character)\b/i);
  assert.match(res.prompt, /Locked static camera/i);
  assert.match(res.prompt, /drifting dust motes/i);
});

test('Phase 2 #5: Concise animation prompt honors enabled cinematic effects and strips conflicting bans', () => {
  const project = createBlankProject('Analog Film Test');
  const fx = createDefaultCinematicEffectsConfig();
  fx.filmGrain = { enabled: true, intensity: 'subtle', timingMode: 'entire_shot' };

  const scene: Scene = {
    ...createNewScene(3),
    charactersInvolved: 'Traveler standing in misty street',
    negativeInstructions: 'No film grain, no watermarks',
    animation: {
      ...createNewScene(3).animation,
      promptStyle: 'concise',
      cameraMovement: 'dolly_in',
      cinematicEffects: fx,
    },
  };

  const res = buildContextualAnimationPrompt(project, scene);
  assert.match(res.prompt, /35mm film grain/i);
  assert.doesNotMatch(res.prompt, /no\s+film\s+grain/i);
  assert.match(res.prompt, /no\s+watermarks/i);
});

test('Phase 2 #6: Backup sanitization preserves valid animation.promptStyle and drops invalid values', () => {
  const project: Project = createBlankProject('Backup Style Check');
  const s1 = createNewScene(1);
  const s2 = {
    ...createNewScene(2),
    animation: {
      ...createNewScene(2).animation,
      promptStyle: 'invalid_mode' as unknown as 'concise',
    },
  };
  project.scenes = [s1, s2];

  const sanitized = sanitizeImportedProjectReferenceControls(project);
  assert.equal(sanitized.scenes[0].animation.promptStyle, 'concise');
  assert.equal(sanitized.scenes[1].animation.promptStyle, undefined);
});

test('Phase 3 #1: Reference First supports Midjourney --ar suffix and omits target resolution', () => {
  const project = createBlankProject('Midjourney Single Engine');
  const scene: Scene = {
    ...createNewScene(1),
    aspectRatio: '9:16',
    resolution: '2K',
    charactersInvolved: 'Weathered slender robot',
    locationAndEnvironment: 'Rainy neon alley',
  };

  const mjRes = runAdaptivePromptEngine(project, scene, {
    promptMode: 'reference_first',
    modelProfile: 'midjourney',
  });
  const genericRes = runAdaptivePromptEngine(project, scene, {
    promptMode: 'reference_first',
    modelProfile: 'universal',
  });

  assert.match(mjRes.optimizedPrompt, /--ar 9:16$/);
  assert.doesNotMatch(mjRes.optimizedPrompt, /target resolution/i);
  assert.match(genericRes.optimizedPrompt, /target resolution 2K/i);
  assert.doesNotMatch(genericRes.optimizedPrompt, /--ar 9:16/);
});

test('Phase 3 #2: Reference First honors optional scene filmGrain and strips conflicting grain bans', () => {
  const project = createBlankProject('Scene Grain Override');
  project.visualDna.visualRestrictions = 'No film grain, no watermarks';

  const fx = createDefaultCinematicEffectsConfig();
  fx.filmGrain = { enabled: true, intensity: 'moderate', timingMode: 'entire_shot' };

  const baseScene = createNewScene(1);
  const scene: Scene = {
    ...baseScene,
    charactersInvolved: 'Lonely traveler in a foggy station',
    negativeInstructions: 'No film grain, no text overlay',
    animation: {
      ...baseScene.animation,
      cinematicEffects: fx,
    },
  };

  const res = runAdaptivePromptEngine(project, scene, {
    promptMode: 'reference_first',
  });

  assert.match(res.optimizedPrompt, /moderate organic 35mm film grain/i);
  assert.doesNotMatch(res.optimizedPrompt, /no\s+film\s+grain/i);
  assert.match(res.optimizedPrompt, /no\s+watermarks/i);
  assert.match(res.optimizedPrompt, /no\s+text\s+overlay/i);
});

test('Phase 3 #3: Reference First emits explicit non-automatic headroom and negativeSpace', () => {
  const project = createBlankProject('Framing Controls');
  const baseScene = createNewScene(1);
  const scene: Scene = {
    ...baseScene,
    shotSize: 'medium_shot',
    charactersInvolved: 'Weathered robot looking off-frame',
    framingControl: {
      ...baseScene.framingControl!,
      enabled: true,
      headroom: 'generous',
      negativeSpace: 'expansive',
    },
  };

  const res = runAdaptivePromptEngine(project, scene, {
    promptMode: 'reference_first',
  });

  assert.match(res.optimizedPrompt, /generous headroom/i);
  assert.match(res.optimizedPrompt, /expansive negative space/i);
});

test('Phase 3 #4: Eliminates false-positive warnings for negated full-body crop, Reference First DNA/filenames, and active reference count', () => {
  const project = createBlankProject('Rust & Soul False-Positive Guard');
  project.visualDna.visualGenre = 'Melancholic retro-futuristic cyberpunk';
  project.lockedDna.visualGenre = true;

  const charRef = {
    id: 'ref_char_crop',
    name: 'RS 03 Character Master (Recorte Plano Medio (MS))',
    category: 'characters' as const,
    role: 'character' as const,
    priority: 5 as const,
    mimeType: 'image/png',
    description: 'Slender weathered humanoid robot',
    dataUrl: 'data:image/png;base64,iVBORw0KGgo=',
    fileName: 'rs03-crop.png',
    uploadedAt: 200,
    isMasterReference: false,
    derivedFromReferenceId: 'ref_char_orig',
  };
  const styleRef = {
    id: 'ref_style_master',
    name: 'RS 01 Artistic Style',
    category: 'master' as const,
    role: 'aesthetic' as const,
    priority: 4 as const,
    mimeType: 'image/png',
    description: 'Rainy cyberpunk mood',
    dataUrl: 'data:image/png;base64,iVBORw0KGgo=',
    fileName: 'rs01.png',
    uploadedAt: 100,
    isMasterReference: true,
  };
  project.references = [styleRef, charRef];

  const baseScene = createNewScene(1);
  const scene: Scene = {
    ...baseScene,
    status: 'approved',
    shotSize: 'medium_shot',
    charactersInvolved: 'Weathered slender robot',
    locationAndEnvironment: 'Rainy neon alley',
    selectedReferenceIds: ['ref_char_crop', 'ref_style_master'],
    referenceControls: {
      ref_char_crop: { role: 'character_identity', priority: 'high', instructions: '' },
      ref_style_master: { role: 'aesthetic', priority: 'medium', instructions: '' },
    },
    framingControl: {
      ...baseScene.framingControl!,
      enabled: true,
      lowerCropBoundary: 'Crop strictly at the waist; no full-body framing',
    },
    generatedPrompt:
      'Use Reference 01 for exact subject identity; Reference 02 for visual style. Vertical 9:16 medium shot (MS).',
  };

  const res = runAdaptivePromptEngine(project, scene, {
    promptMode: 'reference_first',
  });

  // 1. No false "solicita encuadre de cuerpo completo" conflict for "no full-body framing"
  const falseCropConflicts = res.diagnostics.detectedConflicts.filter(
    (c) => c.id.startsWith('conflict_lower_crop_vs_shot_')
  );
  assert.equal(falseCropConflicts.length, 0);

  // 2. Positive full-body request on MS must STILL flag a real conflict
  const realConflictRes = runAdaptivePromptEngine(
    project,
    {
      ...scene,
      framingControl: {
        ...scene.framingControl!,
        lowerCropBoundary: 'Full-body head to toe with feet visible',
      },
    },
    { promptMode: 'reference_first' }
  );
  assert.ok(
    realConflictRes.diagnostics.detectedConflicts.some((c) =>
      c.id.startsWith('conflict_lower_crop_vs_shot_')
    )
  );

  // 3. No false critical semantic integrity errors for omitted locked visualGenre or raw filename
  const criticalErrors = res.diagnostics.validationFindings.filter(
    (f) => f.severity === 'error'
  );
  assert.equal(
    criticalErrors.length,
    0,
    `Expected 0 critical errors in Reference First, got: ${criticalErrors.map((e) => e.titleEs).join('; ')}`
  );

  // 4. No false reference count mismatch when active manifest matches saved prompt references
  const refMismatch = res.diagnostics.sceneConsistencyWarnings.filter(
    (w) => w.id === 'consistency_references'
  );
  assert.equal(refMismatch.length, 0);
});

test('Phase 3 #5: Reference First avoids doubled crop verbs, extracts inline artisticStyle negatives, and dedupes coordinated restrictions', () => {
  const project = createBlankProject('Clean Prose Check');
  project.visualDna.artisticStyle =
    'Retro cyberpunk anime, detailed cel shading. No photorealistic rendering.';
  project.visualDna.visualRestrictions =
    'No overlaid text or watermarks, no photorealistic rendering';

  const baseScene = createNewScene(1);
  const scene: Scene = {
    ...baseScene,
    shotSize: 'medium_close_up',
    focalLength: '85mm Narrativo estándar',
    charactersInvolved: 'Weathered slender robot',
    negativeInstructions: 'No overlaid text, no watermarks',
    framingControl: {
      ...baseScene.framingControl!,
      enabled: true,
      lowerCropBoundary: 'Crop strictly at the waist; no full-body framing',
    },
  };

  const res = runAdaptivePromptEngine(project, scene, {
    promptMode: 'reference_first',
  });

  // No doubled "cropped cleanly at crop..." and no untranslated Spanish lens suffix
  assert.doesNotMatch(res.optimizedPrompt, /cropped cleanly at crop/i);
  assert.match(res.optimizedPrompt, /cropped strictly at the waist/i);
  assert.doesNotMatch(res.optimizedPrompt, /Narrativo|estándar/i);
  assert.match(res.optimizedPrompt, /\b85mm\s+(?:lens|perspective)\b/i);

  // "No photorealistic rendering" must appear only in Restrictions, not leaked into the finish paragraph
  const [beforeRestrictions, restrictionsBlock = ''] = res.optimizedPrompt.split('Restrictions:');
  assert.doesNotMatch(beforeRestrictions, /no photorealistic rendering/i);
  assert.doesNotMatch(beforeRestrictions, /no full-body framing/i);
  assert.match(restrictionsBlock, /no photorealistic rendering/i);
  assert.match(restrictionsBlock, /no full-body framing/i);

  // Coordinated "no overlaid text or watermarks" must be deduplicated AND pass validation with 0 errors
  assert.doesNotMatch(restrictionsBlock, /no overlaid text or watermarks/i);
  const criticalErrors = res.diagnostics.validationFindings.filter(
    (f) => f.severity === 'error'
  );
  assert.equal(
    criticalErrors.length,
    0,
    `Expected 0 critical errors on MCU Reference First prompt, got: ${criticalErrors.map((e) => e.titleEs).join('; ')}`
  );
});

test('Phase 3 #6: Reference First never inverts positive preservation clauses in visualRestrictions and validates Restrictions-leading coordinated negatives', () => {
  const project = createBlankProject('Silent Civilization Sc06 Guard');
  project.visualDna.visualRestrictions =
    'No saturated colors, no overlaid text or watermarks. Preserve the established mask design, ceremonial circular symbol, weathered mineral architecture and desaturated color palette.';
  project.lockedDna.visualRestrictions = true;

  const baseScene = createNewScene(6);
  const scene: Scene = {
    ...baseScene,
    shotSize: 'medium_wide',
    charactersInvolved: 'Solitary female guardian wearing weathered ivory ceremonial mask',
    locationAndEnvironment: 'Vast austere limestone sanctuary chamber',
    negativeInstructions: 'No overlaid text, no watermarks, no glowing water',
  };

  const res = runAdaptivePromptEngine(project, scene, {
    promptMode: 'reference_first',
  });

  // Positive preservation directives must NEVER be inverted into "no Preserve..." inside Restrictions
  assert.doesNotMatch(res.optimizedPrompt, /\bno\s+preserve\b/i);
  assert.doesNotMatch(res.optimizedPrompt, /\bno\s+ceremonial\s+circular\s+symbol\b/i);
  assert.doesNotMatch(res.optimizedPrompt, /\bno\s+weathered\s+mineral\s+architecture\b/i);

  // Leading "Restrictions: No overlaid text, no watermarks" must satisfy "No overlaid text or watermarks" with 0 errors
  const criticalErrors = res.diagnostics.validationFindings.filter(
    (f) => f.severity === 'error'
  );
  assert.equal(
    criticalErrors.length,
    0,
    `Expected 0 critical errors on Silent Civilization Sc06, got: ${criticalErrors.map((e) => `${e.titleEs} (${e.detailEs})`).join('; ')}`
  );
});

test('Phase 3 #7: Reference First blocks characterDesign DNA leak on uninhabited scenes and cleans Spanish depthOfField', () => {
  const project = createBlankProject('Uninhabited Desert Guard');
  project.visualDna.characterDesign =
    'Masked humanoid inhabitants, sculptural unisex matte ivory masks, layered sand-colored linen robes.';

  const baseScene = createNewScene(1);
  const scene: Scene = {
    ...baseScene,
    shotSize: 'wide_shot',
    depthOfField: 'Amplia / profunda',
    charactersInvolved: 'No characters. Completely uninhabited environment.',
    subjectAction: 'Static monumental architecture surrounded by absolute stillness. No human activity.',
    locationAndEnvironment: 'Vast barren mineral desert with an isolated monumental stone gateway.',
  };

  const res = runAdaptivePromptEngine(project, scene, {
    promptMode: 'reference_first',
  });

  assert.doesNotMatch(res.optimizedPrompt, /Masked humanoid inhabitants/i);
  assert.doesNotMatch(res.optimizedPrompt, /matte ivory masks/i);
  assert.doesNotMatch(res.optimizedPrompt, /\bamplia\b/i);
  assert.match(res.optimizedPrompt, /\bdeep depth of field\b/i);
});

test('Phase 3 #8: Explicit animation subjectMovement overrides still-frame motionless pose in scene.subjectAction', () => {
  const project = createBlankProject('Silent Civilization Living Motion');
  const baseScene = createNewScene(6);
  const scene: Scene = {
    ...baseScene,
    status: 'approved',
    charactersInvolved: 'Solitary female guardian wearing weathered ivory ceremonial mask',
    subjectAction: 'Standing motionless in subtle three-quarter profile beside the stone water channel.',
    animation: {
      ...baseScene.animation,
      promptStyle: 'concise',
      cameraMovement: 'dolly_in',
      intensity: 'moderate',
      subjectMovement:
        'The guardian slowly tilts her masked head upward toward the circular skylight, with subtle breathing in her shoulders and gentle linen robe sway in the chamber draft.',
      environmentalMovement:
        'Fine mineral dust drifting through the shaft of daylight and delicate concentric ripples across the shallow stone water channel.',
    },
  };

  const animRes = buildContextualAnimationPrompt(project, scene);
  const primaryCh = animRes.motionPriority?.channels.find((c) => c.id === 'primary_subject');

  assert.notEqual(
    primaryCh?.state,
    'static',
    'Still-frame "standing motionless" in scene.subjectAction must not lock primary_subject to static when animation subjectMovement describes active subtle life'
  );
  assert.match(animRes.prompt, /slowly tilts her masked head upward/i);
  assert.doesNotMatch(animRes.prompt, /allow only subtle secondary motion/i);
  assert.doesNotMatch(animRes.prompt, /Keep the subject stationary in world space/i);
});

test('Phase 3 #9: Concise Image-to-Video omits bloated still-image DNA restrictions while keeping motion restrictions and opening framing anchor', () => {
  const project = createBlankProject('Veo Focus Test');
  project.visualDna.visualRestrictions =
    'No neon lighting, no modern urban elements, no contemporary clothing, no glossy futuristic technology, no cartoon aesthetics. Preserve the established mask design.';
  const baseScene = createNewScene(6);
  const scene: Scene = {
    ...baseScene,
    status: 'approved',
    charactersInvolved: 'Solitary female guardian wearing weathered ivory ceremonial mask',
    negativeInstructions: 'No modern fixtures, no glowing water, no overlaid text',
    animation: {
      ...baseScene.animation,
      promptStyle: 'concise',
      cameraMovement: 'static',
      intensity: 'subtle',
      subjectMovement:
        'Her head turns smoothly toward the skylight, her right hand lifts to lightly gather her linen robe fold, and the chamber breeze ripples her cloak.',
      motionRestrictions: 'No walking away, no mask deformation',
    },
  };

  const animRes = buildContextualAnimationPrompt(project, scene);
  assert.match(animRes.prompt, /exact opening framing of the approved starting keyframe/i);
  assert.match(animRes.prompt, /no walking away/i);
  assert.match(animRes.prompt, /no mask deformation/i);
  assert.doesNotMatch(animRes.prompt, /no neon lighting/i);
  assert.doesNotMatch(animRes.prompt, /no modern urban elements/i);
  assert.doesNotMatch(animRes.prompt, /no cartoon aesthetics/i);
  assert.doesNotMatch(animRes.prompt, /Preserve the established mask design/i);
});

test('Phase 3 #10: Uninhabited architecture-free Reference First scenes emit zero false character errors and strip contradictory architecture DNA', () => {
  const project = createBlankProject('Opening Horizon Guard');
  project.visualDna.artisticStyle =
    'Cinematic photorealism, Archaeological science fiction, Monumental megalithic brutalism, Minimalist surrealism';
  project.visualDna.atmosphericDensity =
    'Fine suspended mineral dust, subtle dry haze. Distant architecture fades softly into pale desaturated horizons. Clear foreground details.';

  const baseScene = createNewScene(9);
  const scene: Scene = {
    ...baseScene,
    name: 'Opening Horizon',
    shotSize: 'extreme_wide',
    focalLength: '35mm',
    charactersInvolved: 'No characters. Completely uninhabited environment.',
    subjectAction: 'Absolute desert stillness with drifting dry mineral haze. No human activity and no structures.',
    locationAndEnvironment: 'Vast desolate mineral desert of pale wind-rippled sand and eroded flat limestone plains.',
    negativeInstructions: 'No architecture, no monoliths, no ruins, no characters, no text, no watermarks',
  };

  const res = runAdaptivePromptEngine(project, scene, {
    promptMode: 'reference_first',
  });

  const criticalErrors = res.diagnostics.validationFindings.filter(
    (f) => f.severity === 'error'
  );
  assert.equal(
    criticalErrors.length,
    0,
    `Expected 0 critical errors on Opening Horizon, got: ${criticalErrors.map((e) => `${e.titleEs} (${e.detailEs})`).join('; ')}`
  );

  const [beforeRestrictions] = res.optimizedPrompt.split('Restrictions:');
  assert.doesNotMatch(beforeRestrictions, /Distant architecture fades/i);
  assert.doesNotMatch(beforeRestrictions, /Monumental megalithic brutalism/i);
  assert.doesNotMatch(beforeRestrictions, /architectural depth/i);
});

test('Phase 3 #11: Absence phrasing ("free of any hands") triggers zero polarity conflict and character-free CU emits zero false Minimal headroom error', () => {
  const project = createBlankProject('Carved Emblem Closing Card');
  const baseScene = createNewScene(10);
  const scene: Scene = {
    ...baseScene,
    name: 'The Carved Emblem',
    shotSize: 'close_up',
    focalLength: '85mm',
    charactersInvolved: 'No characters. Completely uninhabited environment.',
    subjectAction:
      'Unobstructed weathered limestone carving showing the complete incised concentric circular-and-vertical emblem, completely untouched and free of any hands or figures.',
    locationAndEnvironment:
      'Flat weathered pale limestone monolith face filling the frame with fine mineral grain and light settled dust.',
    negativeInstructions: 'No hands, no fingers, no sleeves, no characters, no text, no watermarks',
  };

  const res = runAdaptivePromptEngine(project, scene, {
    promptMode: 'reference_first',
  });

  const polarityConflicts = res.diagnostics.detectedConflicts.filter(
    (c) => c.domain === 'polarity_conflict'
  );
  assert.equal(
    polarityConflicts.length,
    0,
    `Expected 0 false polarity conflicts for "free of any hands", got: ${polarityConflicts.map((c) => c.titleEs).join('; ')}`
  );

  const criticalErrors = res.diagnostics.validationFindings.filter(
    (f) => f.severity === 'error'
  );
  assert.equal(
    criticalErrors.length,
    0,
    `Expected 0 critical errors on character-free CU, got: ${criticalErrors.map((e) => `${e.titleEs} (${e.detailEs})`).join('; ')}`
  );
});

test('Stage 1 #1: Animation prompt supports optional Last Keyframe (First -> Last Frame) transition phrasing', () => {
  const project = createBlankProject('Last Keyframe Transition');
  project.references.push({
    id: 'ref_end_macro',
    category: 'materials',
    role: 'aesthetic',
    name: 'R07 Woven Emblem Reference',
    description: 'Reference end keyframe for macro orbit',
    priority: 4,
    dataUrl: 'data:image/png;base64,iVBORw0KGgo=',
    fileName: 'r07.png',
    mimeType: 'image/png',
    uploadedAt: 1,
  });

  const baseScene = createNewScene(12);
  const scene: Scene = {
    ...baseScene,
    name: 'The Woven Emblem',
    shotSize: 'extreme_close_up',
    status: 'approved',
    animation: {
      ...baseScene.animation,
      promptStyle: 'concise',
      cameraMovement: 'tracking',
      durationSeconds: 3,
      endKeyframeReferenceId: 'ref_end_macro',
      endKeyframeNotes: 'slow lateral micro-orbit settling onto the emblem texture',
    },
  };

  const animRes = buildContextualAnimationPrompt(project, scene);
  assert.match(animRes.prompt, /target closing keyframe/i);
  assert.match(animRes.prompt, /R07 Woven Emblem Reference/i);
  assert.match(animRes.prompt, /slow lateral micro-orbit settling onto the emblem texture/i);
});

test('Stage 1 #2: Backup sanitization preserves VisualReference.archived and AnimationConfig Last Keyframe fields', () => {
  const project = createBlankProject('Stage 1 Backup Roundtrip');
  project.references.push({
    id: 'ref_arch',
    category: 'characters',
    role: 'character',
    name: 'Old Flawed Ref',
    description: 'Archived ref',
    priority: 2,
    dataUrl: 'data:image/png;base64,iVBORw0KGgo=',
    fileName: 'old.png',
    mimeType: 'image/png',
    uploadedAt: 1,
    archived: true,
  });
  project.scenes[0] = {
    ...project.scenes[0],
    animation: {
      ...project.scenes[0].animation,
      endKeyframeReferenceId: 'ref_arch',
      endKeyframeNotes: 'Smooth transition into final angle',
    },
  };

  const sanitized = sanitizeImportedProjectReferenceControls(project);
  assert.equal(sanitized.references[0]?.archived, true);
  assert.equal(sanitized.scenes[0]?.animation.endKeyframeReferenceId, 'ref_arch');
  assert.equal(
    sanitized.scenes[0]?.animation.endKeyframeNotes,
    'Smooth transition into final angle'
  );
});

test('Migration #1: migrateSilentCivilizationProjectName renames all text occurrences cleanly without mutating dataUrl or IDs', () => {
  const project = createBlankProject(
    'The Silent Civilization',
    'Corto sobre THE SILENT CIVILIZATION y su mundo antiguo.',
    'The silent civilization en el desierto.'
  );
  project.visualDna.artisticStyle = 'Monumental sci-fi for Silent Civilization';
  project.references.push({
    id: 'ref_silent_civilization_01',
    category: 'master',
    role: 'aesthetic',
    name: 'The Silent Civilization — Master',
    description: 'Referencia maestra de the silent civilization',
    priority: 5,
    dataUrl: 'data:image/png;base64,silent_civilization_untouched',
    fileName: 'the_silent_civilization_master.png',
    mimeType: 'image/png',
    uploadedAt: 1,
  });
  project.scenes[0] = {
    ...project.scenes[0],
    name: 'Opening of The Silent Civilization',
    narrativeDescription: 'Ancient civilization remains silent in The Silent Civilization.',
    generatedPrompt: 'THE SILENT CIVILIZATION opening shot',
  };

  const { project: migrated, changed } = migrateSilentCivilizationProjectName(project);
  assert.equal(changed, true);
  assert.equal(migrated.name, 'The Silent Covenant');
  assert.equal(migrated.description, 'Corto sobre THE SILENT COVENANT y su mundo antiguo.');
  assert.equal(migrated.creativeConcept, 'The silent covenant en el desierto.');
  assert.equal(migrated.visualDna.artisticStyle, 'Monumental sci-fi for Silent Covenant');
  assert.equal(migrated.references[0]?.id, 'ref_silent_civilization_01');
  assert.equal(migrated.references[0]?.name, 'The Silent Covenant — Master');
  assert.equal(migrated.references[0]?.fileName, 'the_silent_covenant_master.png');
  assert.equal(
    migrated.references[0]?.dataUrl,
    'data:image/png;base64,silent_civilization_untouched'
  );
  assert.equal(migrated.scenes[0]?.name, 'Opening of The Silent Covenant');
  assert.equal(
    migrated.scenes[0]?.narrativeDescription,
    'Ancient civilization remains silent in The Silent Covenant.'
  );
  assert.equal(migrated.scenes[0]?.generatedPrompt, 'THE SILENT COVENANT opening shot');

  const secondPass = migrateSilentCivilizationProjectName(migrated);
  assert.equal(secondPass.changed, false);
});

test('Migration #2: migrateSilentCovenantMetalCover assigns R07 Materials AgedMetal reference as cover cleanly', () => {
  const project = createBlankProject('The Silent Covenant');
  project.coverImageUrl = '';
  project.references.push(
    {
      id: 'ref_stone',
      category: 'materials',
      role: 'aesthetic',
      name: 'R07 Materials AncientStone',
      description: 'Weathered limestone and sandstone',
      priority: 4,
      dataUrl: 'data:image/jpeg;base64,ANCIENT_STONE',
      fileName: 'R07_Materials_AncientStone.jpeg',
      mimeType: 'image/jpeg',
      uploadedAt: 1,
    },
    {
      id: 'ref_1796090562850_0_sdr6',
      category: 'materials',
      role: 'aesthetic',
      name: 'R07 Materials AgedMetal',
      description: 'Aged bronze, oxidized metallic surfaces',
      priority: 4,
      dataUrl: 'data:image/jpeg;base64,AGED_METAL_SYMBOL',
      fileName: 'R07_Materials_AgedMetal.jpeg',
      mimeType: 'image/jpeg',
      uploadedAt: 2,
    }
  );

  // Assigns AgedMetal cover when empty
  const first = migrateSilentCovenantMetalCover(project, { force: true });
  assert.equal(first.changed, true);
  assert.equal(first.matchedProject, true);
  assert.equal(first.project.coverImageUrl, 'data:image/jpeg;base64,AGED_METAL_SYMBOL');

  // Idempotent on second pass
  const second = migrateSilentCovenantMetalCover(first.project, { force: true });
  assert.equal(second.changed, false);

  // Respects user manual override when force is false
  const manuallyChanged: Project = {
    ...first.project,
    coverImageUrl: 'data:image/jpeg;base64,USER_CUSTOM_COVER',
  };
  const gentle = migrateSilentCovenantMetalCover(manuallyChanged, { force: false });
  assert.equal(gentle.changed, false);
  assert.equal(gentle.project.coverImageUrl, 'data:image/jpeg;base64,USER_CUSTOM_COVER');

  // Leaves unrelated projects untouched
  const otherProject = createBlankProject('Another Film');
  otherProject.references = [...project.references];
  const otherRes = migrateSilentCovenantMetalCover(otherProject, { force: true });
  assert.equal(otherRes.changed, false);
  assert.equal(otherRes.matchedProject, false);
  assert.equal(otherRes.project.coverImageUrl, '');
});

test('Director IA Batch Edit: updates Visual DNA and selected scenes, clears manual prompt locks, and respects selective toggles', () => {
  const project = createBlankProject('Tokyo Rooftop Cyberpunk');
  project.visualDna.characterDesign = 'Cyberpunk courier in neon jacket';
  project.visualDna.visualRestrictions = 'No watermarks';
  project.scenes = [
    {
      ...createNewScene(1),
      name: 'Rainy Rooftop',
      status: 'approved',
      charactersInvolved: 'Lone cyberpunk courier standing near the edge',
      subjectAction: 'Courier looks over neon skyline',
      negativeInstructions: 'No text',
      generatedPrompt: 'A lone cyberpunk courier standing near the edge in neon jacket.',
      isPromptManuallyEdited: true,
    },
    {
      ...createNewScene(2),
      name: 'Neon Vent Steam',
      charactersInvolved: 'Courier walking past exhaust fans',
      subjectAction: 'Walking through rain',
      negativeInstructions: 'No text',
      isPromptManuallyEdited: true,
    },
  ];

  const batch = {
    summaryEs: 'Eliminar personas del ADN visual y de las escenas 1 y 2',
    visualDnaPatch: {
      characterDesign:
        'No human characters or protagonists — purely architectural, atmospheric, and environmental focus.',
      visualRestrictions: 'No watermarks, no people, no humans, no silhouettes',
    },
    scenePatches: [
      {
        sceneNumber: 1,
        charactersInvolved: 'No characters. Completely uninhabited environment.',
        subjectAction: 'Rain falls across empty wet concrete rooftop under flickering holograms.',
        negativeInstructions: 'No text, no people, no humans, no silhouettes',
        animation: {
          subjectMovement: '',
          environmentalMovement: 'Steady rain ripples and rising steam from rooftop vents.',
        },
      },
      {
        sceneNumber: 2,
        charactersInvolved: 'No characters. Completely uninhabited environment.',
        subjectAction: 'Industrial rooftop exhaust fans spinning slowly in rain.',
        negativeInstructions: 'No text, no people, no humans',
      },
    ],
  };

  // Selective apply: ADN visual + Scene 1 only (Scene 2 excluded)
  const partial = applyDirectorBatchEditToProject(project, batch, {
    applyVisualDna: true,
    selectedSceneNumbers: [1],
  });
  assert.deepEqual(partial.updatedDnaFields, ['characterDesign', 'visualRestrictions']);
  assert.deepEqual(partial.updatedSceneNumbers, [1]);
  assert.match(partial.project.visualDna.characterDesign, /No human characters/i);
  assert.equal(
    partial.project.scenes[0]?.charactersInvolved,
    'No characters. Completely uninhabited environment.'
  );
  assert.equal(partial.project.scenes[0]?.animation.subjectMovement, '');
  assert.equal(partial.project.scenes[0]?.isPromptManuallyEdited, false);
  // Approved scene 1 must immediately regenerate generatedPrompt without stale character text
  assert.doesNotMatch(partial.project.scenes[0]?.generatedPrompt ?? '', /cyberpunk courier/i);
  assert.match(partial.project.scenes[0]?.generatedPrompt ?? '', /wet concrete rooftop/i);
  // Scene 2 keeps its characters since it was unchecked, but resets manual prompt lock because DNA changed
  assert.equal(partial.project.scenes[1]?.charactersInvolved, 'Courier walking past exhaust fans');
  assert.equal(partial.project.scenes[1]?.isPromptManuallyEdited, false);

  // Full apply: ADN + both scenes
  const full = applyDirectorBatchEditToProject(project, batch);
  assert.deepEqual(full.updatedSceneNumbers, [1, 2]);
  assert.equal(
    full.project.scenes[1]?.charactersInvolved,
    'No characters. Completely uninhabited environment.'
  );
  assert.doesNotMatch(full.project.scenes[1]?.generatedPrompt ?? '', /walking past/i);
});

test('Director IA Reference Handoff: resolves category, framing, matched active library refs, and forwards chat images capped at 3', () => {
  const project = createBlankProject('Neon Rooftop');
  project.scenes[0].aspectRatio = '16:9';
  project.references.push(
    {
      id: 'ref_metal',
      category: 'materials',
      role: 'aesthetic',
      name: 'R07 Materials AgedMetal',
      description: 'Oxidized metal relief',
      priority: 4,
      dataUrl: 'data:image/jpeg;base64,METAL_REF',
      fileName: 'metal.jpg',
      mimeType: 'image/jpeg',
      uploadedAt: 1,
    },
    {
      id: 'ref_archived_old',
      category: 'characters',
      role: 'character',
      name: 'Old Archived Figure',
      description: 'Archived ref',
      priority: 2,
      dataUrl: 'data:image/jpeg;base64,ARCHIVED_REF',
      fileName: 'old.jpg',
      mimeType: 'image/jpeg',
      uploadedAt: 2,
      archived: true,
    }
  );

  const resolved = resolveReferenceDirectiveForStudio(
    project,
    {
      titleEs: 'Tetera de hierro fundido bajo neón',
      category: 'tech_props',
      aspectRatio: '9:16',
      angleOrFraming: 'Detalle macro de textura',
      subjectBrief: 'Tetera de hierro fundido húmeda sobre piedra oscura con vapor sutil.',
      notes: 'Sin manos ni personas visibles.',
      variationMode: 'project_dna_fusion',
      influenceType: 'materials',
      baseLibraryReferenceNames: ['R07 Materials AgedMetal', 'Old Archived Figure'],
      suggestedName: 'R09 — Tetera de hierro fundido',
    },
    [
      { name: 'Boceto 1', dataUrl: 'data:image/png;base64,CHAT_1' },
      { name: 'Boceto 2', dataUrl: 'data:image/png;base64,CHAT_2' },
      { name: 'Boceto 3', dataUrl: 'data:image/png;base64,CHAT_3' },
      { name: 'Boceto 4', dataUrl: 'data:image/png;base64,CHAT_4' },
      { name: 'Boceto 5', dataUrl: 'data:image/png;base64,CHAT_5' },
      { name: 'Boceto 6', dataUrl: 'data:image/png;base64,CHAT_6' },
    ]
  );

  assert.equal(resolved.category, 'tech_props');
  assert.equal(resolved.aspectRatio, '9:16');
  assert.equal(resolved.angleOrFraming, 'Detalle macro de textura, emblema o material');
  assert.equal(resolved.suggestedName, 'R09 — Tetera de hierro fundido');
  assert.equal(resolved.inspirationItems.length, 6);
  assert.equal(resolved.inspirationItems[0]?.libraryRefId, 'ref_metal');
  assert.equal(resolved.inspirationItems[0]?.influenceType, 'materials');
  assert.equal(resolved.inspirationItems[1]?.name, 'Boceto 1');
  assert.equal(resolved.inspirationItems[5]?.name, 'Boceto 5');

  // Falls back safely on invalid studio category ('approved_scenes') and uses project scene aspect ratio
  const fallback = resolveReferenceDirectiveForStudio(project, {
    titleEs: '',
    category: 'approved_scenes',
    aspectRatio: 'invalid' as unknown as '9:16',
    angleOrFraming: 'Encuadre cenital personalizado',
    subjectBrief: 'Textura húmeda de concreto.',
  });
  assert.equal(fallback.category, 'master');
  assert.equal(fallback.aspectRatio, '16:9');
  assert.equal(fallback.angleOrFraming, 'Encuadre cenital personalizado');
});

test('Local Reference Prompt Compiler: compiles 16:9 Imagen Madre prompt deterministically from 6 visual references with anti-copy synthesis', () => {
  const project = createBlankProject('Arid Mecha World');
  project.visualDna.artisticStyle = 'Cinematic sci-fi photorealism';
  project.visualDna.materialsAndTextures = 'Weathered brushed titanium, desert-dusted concrete';

  const result = compileLocalReferencePrompt(project, {
    category: 'master',
    aspectRatio: '16:9',
    angleOrFraming: MASTER_WORLD_16_9_FRAMING,
    subjectBrief:
      'En este universo existen robots gigantes estilo mechas, tecnología cyberpunk mezclada con paisajes áridos, personaje principal y personajes humanos predominantes con mejoras cyborg, arquitectura, vehículos y simbología.',
    notes: 'Que no sea copia exacta de ninguna referencia',
    variationMode: 'controlled_exploration',
    inspirationItems: [
      { id: '1', name: 'Ref Estilo', dataUrl: 'data:image/jpeg;base64,A', influenceType: 'style', note: '', source: 'upload' },
      { id: '2', name: 'Ref Mecha', dataUrl: 'data:image/jpeg;base64,B', influenceType: 'form', note: 'silueta industrial', source: 'upload' },
      { id: '3', name: 'Ref Arquitectura', dataUrl: 'data:image/jpeg;base64,C', influenceType: 'composition', note: '', source: 'upload' },
      { id: '4', name: 'Ref Materiales', dataUrl: 'data:image/jpeg;base64,D', influenceType: 'materials', note: '', source: 'upload' },
      { id: '5', name: 'Ref Luz', dataUrl: 'data:image/jpeg;base64,E', influenceType: 'lighting_color', note: '', source: 'upload' },
      { id: '6', name: 'Ref Cyborg', dataUrl: 'data:image/jpeg;base64,F', influenceType: 'trend', note: '', source: 'upload' },
    ],
  });

  assert.match(result.englishPrompt, /Reference Synthesis \(6 attached reference images\)/i);
  assert.match(result.englishPrompt, /Image #1 \[Ref Estilo\]/i);
  assert.match(result.englishPrompt, /Image #6 \[Ref Cyborg\]/i);
  assert.match(result.englishPrompt, /Do NOT copy any single reference image verbatim/i);
  assert.match(result.englishPrompt, /16:9/i);
  assert.match(result.englishPrompt, /colossal industrial mecha robots/i);
  assert.match(result.englishPrompt, /weathered cyberpunk technology/i);
  assert.match(result.englishPrompt, /vast arid desert landscapes/i);
  assert.match(result.englishPrompt, /no text, no typography/i);
  assert.match(result.visualAnalysisEs ?? '', /#1 "Ref Estilo"/);
  assert.match(result.visualAnalysisEs ?? '', /#6 "Ref Cyborg"/);
});

test('Reference Studio Autofill & Refinements: auto-fills from washed DNA and compiles aspect buttons + refinement directives', () => {
  const project = createBlankProject('Desert Ligne Claire', '', '', 'washed_desert_ligne_claire');
  project.references.push({
    id: 'ref_master_1',
    category: 'master',
    role: 'aesthetic',
    name: 'Imagen Madre 16:9',
    description: 'Master ref',
    priority: 5,
    dataUrl: '/assets/master_ref_washed.jpg',
    fileName: 'master.jpg',
    mimeType: 'image/jpeg',
    uploadedAt: 1,
  });

  const draft = autoFillReferenceFromProject(project, 'characters');
  assert.equal(draft.aspectRatio, '9:16');
  assert.equal(draft.aspectControls.colorTreatment, 'sun_bleached_washed');
  assert.equal(draft.aspectControls.lighting, 'high_key_desert');
  assert.equal(draft.aspectControls.renderingStyle, 'ligne_claire_fine');
  assert.equal(draft.aspectControls.background, 'clean_empty_horizon');
  assert.equal(draft.recommendedMasterRefId, 'ref_master_1');

  const compiled = compileLocalReferencePrompt(project, {
    category: 'characters',
    aspectRatio: draft.aspectRatio,
    angleOrFraming: draft.angleOrFraming,
    subjectBrief: draft.subjectBrief,
    notes: draft.notes,
    variationMode: draft.variationMode,
    inspirationItems: [],
    aspectControls: {
      ...draft.aspectControls,
      noBackgroundFixed: false,
      background: 'no_background_structures',
    },
    refinementDirectives: ['borrar la estructura del fondo', 'color más lavado'],
  });

  assert.match(compiled.englishPrompt, /Selected Reference Aspects/i);
  assert.match(compiled.englishPrompt, /Remove all background towers/i);
  assert.match(compiled.englishPrompt, /Sun-bleached washed-out pastel/i);
  assert.match(compiled.englishPrompt, /Requested Adjustments & Refinements/i);
  assert.match(compiled.englishPrompt, /completely remove all background structures/i);
  assert.match(compiled.englishPrompt, /sun-bleached washed-out chalky pastel colors/i);
});

test('Reference Studio Variations: cycles distinct character variations and translates Spanish variation/washed requests', () => {
  const v1 = buildReferenceVariationDirective('characters', 1, {
    customNoteEs: 'solo más lavado',
    hasBaseImage: true,
    enforceWashedColor: true,
  });
  const v2 = buildReferenceVariationDirective('characters', 2, {
    hasBaseImage: true,
    enforceWashedColor: true,
  });

  assert.equal(v1.variationNumber, 1);
  assert.equal(v2.variationNumber, 2);
  assert.notEqual(v1.englishDirective, v2.englishDirective);
  assert.match(v1.englishDirective, /Variation #1/i);
  assert.match(v1.englishDirective, /desaturate|lower saturation by 35-45%/i);
  assert.match(v1.englishDirective, /aesthetic, line-weight, and quality benchmark/i);
  assert.match(
    normalizeBriefToEnglish('Hacer variación de personaje'),
    /distinct character design variation/i
  );
});

test('Reference Studio Subject Variation & Validation Edit Flow: emits subject variation lock and surgical edit prompt for uploaded result', () => {
  const project = createBlankProject('Desert Ligne Claire', '', '', 'washed_desert_ligne_claire');
  const draft = autoFillReferenceFromProject(project, 'characters');

  const compiledWithSubjectVar = compileLocalReferencePrompt(project, {
    category: 'characters',
    aspectRatio: '9:16',
    angleOrFraming: draft.angleOrFraming,
    subjectBrief: draft.subjectBrief,
    notes: draft.notes,
    variationMode: draft.variationMode,
    inspirationItems: [],
    aspectControls: {
      ...draft.aspectControls,
      subjectVariation: 'subject_variation',
    },
  });

  assert.match(compiledWithSubjectVar.englishPrompt, /Subject Variation:/i);
  assert.match(compiledWithSubjectVar.englishPrompt, /COMPLETELY DIFFERENT CHARACTER/i);
  assert.match(compiledWithSubjectVar.englishPrompt, /STRICTLY NO BACKGROUND/i);

  const editPrompt = compileLocalReferenceEditPrompt(project, {
    category: 'characters',
    aspectRatio: '9:16',
    uploadedImageName: 'Warrior_sheet_v1',
    masterReferenceName: 'R01 — Imagen Madre 16:9',
    changeRequests: ['solo le faltó más lavado'],
    aspectControls: draft.aspectControls,
  });

  assert.match(editPrompt.englishPrompt, /Direct Image Edit \(Validation Pass\)/i);
  assert.match(editPrompt.englishPrompt, /Image #1 \[Warrior_sheet_v1\]/i);
  assert.match(editPrompt.englishPrompt, /Image #2 \[R01 — Imagen Madre 16:9\]/i);
  assert.match(editPrompt.englishPrompt, /Preserve strictly unchanged: exact subject identity/i);
  assert.match(editPrompt.englishPrompt, /Apply ONLY these targeted corrections/i);
  assert.match(editPrompt.englishPrompt, /washed-out/i);
});

test('Reference Studio Character Profile Controls: compiles distinct character, gender, right angle, action pose, and fixed no-background', () => {
  const project = createBlankProject('Desert Ligne Claire', '', '', 'washed_desert_ligne_claire');
  const draft = autoFillReferenceFromProject(project, 'characters');

  const compiled = compileLocalReferencePrompt(project, {
    category: 'characters',
    aspectRatio: '9:16',
    angleOrFraming: draft.angleOrFraming,
    subjectBrief: '',
    variationMode: 'controlled_exploration',
    inspirationItems: [],
    aspectControls: {
      ...draft.aspectControls,
      subjectVariation: 'subject_variation',
      characterGender: 'male',
      characterAngle: 'right_angle',
      characterPose: 'performing_action',
      characterActionText: 'reparando un dispositivo mecánico',
      noBackgroundFixed: true,
    },
  });

  assert.match(compiled.englishPrompt, /COMPLETELY DIFFERENT CHARACTER/i);
  assert.match(compiled.englishPrompt, /Male human character/i);
  assert.match(compiled.englishPrompt, /right three-quarter \(3\/4 right\)/i);
  assert.match(compiled.englishPrompt, /mid-action/i);
  assert.match(compiled.englishPrompt, /reparando un dispositivo mecánico/i);
  assert.match(compiled.englishPrompt, /STRICTLY NO BACKGROUND/i);
  assert.match(compiled.englishPrompt, /ZERO animals\/dogs/i);
});

test('Reference Studio Robot/Titan Safeguards: blocks human DNA/face leak for robot_titan button, Spanish keyword auto-detection, and tech_props', () => {
  const project = createBlankProject('Titans', '', '', 'washed_desert_ligne_claire');
  project.visualDna.characterDesign =
    'Lean, ascetic humans, monastic aesthetic with high-tech accessories';

  // 1. Explicit Robot / Titan subject type selected in Characters profile
  const robotDraft = autoFillReferenceFromProject(project, 'characters', {
    characterSubjectType: 'robot_titan',
  });
  const compiledRobot = compileLocalReferencePrompt(project, {
    category: 'characters',
    aspectRatio: '9:16',
    angleOrFraming: robotDraft.angleOrFraming,
    subjectBrief: robotDraft.subjectBrief,
    variationMode: 'controlled_exploration',
    inspirationItems: [],
    aspectControls: {
      ...robotDraft.aspectControls,
      characterSubjectType: 'robot_titan',
      subjectVariation: 'subject_variation',
      characterGender: 'male', // must be ignored for robots
      noBackgroundFixed: true,
    },
  });

  assert.match(compiledRobot.englishPrompt, /ROBOT \/ TITAN/i);
  assert.match(compiledRobot.englishPrompt, /ZERO human faces/i);
  assert.match(compiledRobot.englishPrompt, /ZERO humans/i);
  assert.doesNotMatch(compiledRobot.englishPrompt, /Lean, ascetic humans/i);
  assert.doesNotMatch(compiledRobot.englishPrompt, /different human character/i);
  assert.doesNotMatch(compiledRobot.englishPrompt, /Character Gender:/i);
  assert.doesNotMatch(compiledRobot.englishPrompt, /new facial features/i);

  // 2. Auto-detects "robot titánico" even if user kept default human toggle
  const autoDetectedRobot = compileLocalReferencePrompt(project, {
    category: 'characters',
    aspectRatio: '9:16',
    angleOrFraming: robotDraft.angleOrFraming,
    subjectBrief: 'Robot titánico gigante con cables y manto naranja',
    variationMode: 'controlled_exploration',
    inspirationItems: [],
    aspectControls: {
      ...createDefaultReferenceAspectControls('characters'),
      subjectVariation: 'subject_variation',
    },
  });

  assert.match(autoDetectedRobot.englishPrompt, /colossal mechanical robotic titan/i);
  assert.match(autoDetectedRobot.englishPrompt, /COMPLETELY DIFFERENT ROBOT \/ TITAN UNIT/i);
  assert.doesNotMatch(autoDetectedRobot.englishPrompt, /Lean, ascetic humans/i);
  assert.doesNotMatch(autoDetectedRobot.englishPrompt, /different human character/i);

  // 3. tech_props variation must never leak face/hair/shaved head language
  const propDraft = autoFillReferenceFromProject(project, 'tech_props');
  const compiledProp = compileLocalReferencePrompt(project, {
    category: 'tech_props',
    aspectRatio: '16:9',
    angleOrFraming: propDraft.angleOrFraming,
    subjectBrief: propDraft.subjectBrief,
    variationMode: 'controlled_exploration',
    inspirationItems: [],
    aspectControls: {
      ...propDraft.aspectControls,
      subjectVariation: 'subject_variation',
    },
  });

  assert.doesNotMatch(compiledProp.englishPrompt, /hair\/shaved head|facial structure|hairstyle/i);
});

test('Reference Studio Archetype & Helmet Safeguards: preserves closed helmet and flight suit from Image #2 without leaking generic monastic characterDesign DNA', () => {
  const project = createBlankProject('Titans', '', '', 'washed_desert_ligne_claire');
  project.visualDna.characterDesign =
    'Lean, ascetic humans, monastic aesthetic with high-tech accessories';

  const draft = autoFillReferenceFromProject(project, 'characters', {
    characterSubjectType: 'human',
    hasSourceImage: true,
    subjectVariation: 'archetype_variation',
    characterHeadgear: 'closed_helmet',
  });

  const compiled = compileLocalReferencePrompt(project, {
    category: 'characters',
    aspectRatio: '9:16',
    angleOrFraming: draft.angleOrFraming,
    subjectBrief: draft.subjectBrief,
    variationMode: draft.variationMode,
    inspirationItems: [
      {
        id: 'slot_master_1',
        name: 'Imagen Madre 16:9',
        dataUrl: '/assets/master_ref_washed.jpg',
        influenceType: 'lighting_color',
        note: 'Estilo y color lavado',
        source: 'library',
      },
      {
        id: 'src_helmet_explorer',
        name: 'Explorador casco blanco',
        dataUrl: '/assets/secondary_char_clean.jpg',
        influenceType: 'form',
        note: 'Conservar arquetipo de casco cerrado y traje acolchado naranja',
        source: 'upload',
      },
    ],
    aspectControls: {
      ...draft.aspectControls,
      subjectVariation: 'archetype_variation',
      characterHeadgear: 'closed_helmet',
      characterGender: 'male', // must be ignored when closed_helmet is active
      noBackgroundFixed: true,
    },
  });

  assert.match(compiled.englishPrompt, /FAITHFUL ARCHETYPE VARIATION/i);
  assert.match(compiled.englishPrompt, /CLOSED OPAQUE HELMET \/ MASK/i);
  assert.doesNotMatch(compiled.englishPrompt, /Lean, ascetic humans/i);
  assert.doesNotMatch(compiled.englishPrompt, /COMPLETELY DIFFERENT CHARACTER/i);
  assert.doesNotMatch(compiled.englishPrompt, /Character Gender:/i);
});

test('Reference Studio Biomechanical Colossus & Scale Toggle: preserves organic-biomechanical titan without mecha override, handles "no es un robot" auto-detection, and supports human scale figure', () => {
  const project = createBlankProject('Titans', '', '', 'washed_desert_ligne_claire');
  project.visualDna.characterDesign =
    'Lean, ascetic humans, monastic aesthetic with high-tech accessories';

  // 1. Explicit biomech_colossus + preserve_subject + includeHumanScaleFigure
  const biomechDraft = autoFillReferenceFromProject(project, 'characters', {
    characterSubjectType: 'biomech_colossus',
    hasSourceImage: true,
    subjectVariation: 'preserve_subject',
  });

  const compiledBiomech = compileLocalReferencePrompt(project, {
    category: 'characters',
    aspectRatio: '9:16',
    angleOrFraming: biomechDraft.angleOrFraming,
    subjectBrief: biomechDraft.subjectBrief,
    variationMode: biomechDraft.variationMode,
    inspirationItems: [
      {
        id: 'slot_master_1',
        name: 'Imagen Madre 16:9',
        dataUrl: '/assets/master_ref_washed.jpg',
        influenceType: 'lighting_color',
        note: 'Estilo y color lavado',
        source: 'library',
      },
      {
        id: 'src_colossus',
        name: 'Titán colosal templo',
        dataUrl: '/assets/aistudio/Screenshot_20261207-161517_Instagram_512d958b.png',
        influenceType: 'form',
        note: 'Conservar titán orgánico-biomecánico',
        source: 'upload',
      },
    ],
    aspectControls: {
      ...biomechDraft.aspectControls,
      characterSubjectType: 'biomech_colossus',
      subjectVariation: 'preserve_subject',
      includeHumanScaleFigure: true,
      noBackgroundFixed: true,
    },
  });

  assert.match(compiledBiomech.englishPrompt, /ORGANIC-BIOMECHANICAL|ORGANIC-CYBORG/i);
  assert.match(compiledBiomech.englishPrompt, /NOT an armored mecha robot/i);
  assert.match(compiledBiomech.englishPrompt, /Monumental Scale Reference/i);
  assert.match(compiledBiomech.englishPrompt, /ZERO temples/i);
  assert.doesNotMatch(compiledBiomech.englishPrompt, /STRICTLY NON-HUMAN MECHANICAL ROBOT/i);
  assert.doesNotMatch(compiledBiomech.englishPrompt, /Lean, ascetic humans/i);

  // 2. Auto-detection when user writes "titán colosal que no es un robot" even with default 'human'
  const negatedRobotAuto = compileLocalReferencePrompt(project, {
    category: 'characters',
    aspectRatio: '9:16',
    angleOrFraming: 'Cuerpo completo (ficha)',
    subjectBrief: 'Titán colosal malo que no es un robot',
    variationMode: 'project_dna_fusion',
    inspirationItems: [],
    aspectControls: {
      ...createDefaultReferenceAspectControls('characters'),
      characterSubjectType: 'human',
      subjectVariation: 'archetype_variation',
      noBackgroundFixed: true,
    },
  });

  assert.match(negatedRobotAuto.englishPrompt, /ORGANIC-BIOMECHANICAL|ORGANIC-CYBORG/i);
  assert.match(negatedRobotAuto.englishPrompt, /NOT an armored mecha robot/i);
  assert.doesNotMatch(negatedRobotAuto.englishPrompt, /STRICTLY NON-HUMAN MECHANICAL ROBOT/i);
  assert.doesNotMatch(negatedRobotAuto.englishPrompt, /Lean, ascetic humans/i);

  // 3. Robot titan with includeHumanScaleFigure enabled permits only the single tiny scale human
  const robotWithScale = compileLocalReferencePrompt(project, {
    category: 'characters',
    aspectRatio: '9:16',
    angleOrFraming: 'Cuerpo completo (ficha)',
    subjectBrief: 'Robot titánico mecánico colosal',
    variationMode: 'project_dna_fusion',
    inspirationItems: [],
    aspectControls: {
      ...createDefaultReferenceAspectControls('characters'),
      characterSubjectType: 'robot_titan',
      includeHumanScaleFigure: true,
      noBackgroundFixed: true,
    },
  });

  assert.match(robotWithScale.englishPrompt, /STRICTLY MECHANICAL ROBOT/i);
  assert.match(robotWithScale.englishPrompt, /Monumental Scale Reference/i);
  assert.match(robotWithScale.englishPrompt, /keep ONLY the single tiny scale-reference human/i);

  // 4. Biomech 3-tier identity separation: preserve_subject vs archetype_variation vs subject_variation
  const siblingDraft = autoFillReferenceFromProject(project, 'characters', {
    characterSubjectType: 'biomech_colossus',
    hasSourceImage: true,
    subjectVariation: 'archetype_variation',
  });
  const compiledSibling = compileLocalReferencePrompt(project, {
    category: 'characters',
    aspectRatio: '9:16',
    angleOrFraming: siblingDraft.angleOrFraming,
    subjectBrief: siblingDraft.subjectBrief,
    variationMode: siblingDraft.variationMode,
    inspirationItems: [
      {
        id: 'slot_master_1',
        name: 'Imagen Madre 16:9',
        dataUrl: '/assets/master_ref_washed.jpg',
        influenceType: 'lighting_color',
        note: 'Estilo lavado',
        source: 'library',
      },
      {
        id: 'src_colossus',
        name: 'Titán colosal templo',
        dataUrl: '/assets/aistudio/Screenshot_20261207-161517_Instagram_512d958b.png',
        influenceType: 'form',
        note: 'Variación fiel rediseñada',
        source: 'upload',
      },
    ],
    aspectControls: {
      ...siblingDraft.aspectControls,
      characterSubjectType: 'biomech_colossus',
      subjectVariation: 'archetype_variation',
      noBackgroundFixed: true,
    },
  });

  const radicalDraft = autoFillReferenceFromProject(project, 'characters', {
    characterSubjectType: 'biomech_colossus',
    hasSourceImage: true,
    subjectVariation: 'subject_variation',
  });
  const compiledRadical = compileLocalReferencePrompt(project, {
    category: 'characters',
    aspectRatio: '9:16',
    angleOrFraming: radicalDraft.angleOrFraming,
    subjectBrief: radicalDraft.subjectBrief,
    variationMode: radicalDraft.variationMode,
    inspirationItems: [
      {
        id: 'slot_master_1',
        name: 'Imagen Madre 16:9',
        dataUrl: '/assets/master_ref_washed.jpg',
        influenceType: 'lighting_color',
        note: 'Estilo lavado',
        source: 'library',
      },
      {
        id: 'src_colossus',
        name: 'Titán colosal templo',
        dataUrl: '/assets/aistudio/Screenshot_20261207-161517_Instagram_512d958b.png',
        influenceType: 'trend',
        note: 'Referencia de género únicamente',
        source: 'upload',
      },
    ],
    aspectControls: {
      ...radicalDraft.aspectControls,
      characterSubjectType: 'biomech_colossus',
      subjectVariation: 'subject_variation',
      noBackgroundFixed: true,
    },
  });

  assert.match(compiledBiomech.englishPrompt, /EXACT 1:1 BIOMECHANICAL COLOSSUS/i);
  assert.match(compiledSibling.englishPrompt, /SIBLING ARCHETYPE VARIATION/i);
  assert.match(compiledSibling.englishPrompt, /shoulder pylons|spoked dorsal halo/i);
  assert.match(compiledRadical.englishPrompt, /RADICALLY DIFFERENT BIOMECHANICAL COLOSSUS/i);
  assert.match(compiledRadical.englishPrompt, /CRITICAL ANTI-CLONE RULE/i);
  assert.match(compiledRadical.englishPrompt, /STRICTLY FORBIDDEN to reuse Image #2/i);
  assert.match(compiledRadical.englishPrompt, /asymmetrical limbs|asymmetric limbs/i);
  assert.match(compiledRadical.guidanceEs, /SOLO la Imagen #1/i);
});

test('Reference Library Biomechanical Titan & Empty Comment Backfill: creates 9:16 colossus ref and populates only blank comments', () => {
  const titanRef = createBiomechanicalTitanReference(1700000000000);
  assert.equal(titanRef.id, 'ref_biomech_titan_clean_9_16');
  assert.equal(titanRef.dataUrl, '/assets/biomech_titan_ref_scale_9_16.jpg');
  assert.equal(titanRef.width, 1530);
  assert.equal(titanRef.height, 2720);
  assert.match(titanRef.description, /cuatro brazos asimétricos/i);

  // Existing comments must never be overwritten
  const untouched = buildAutoReferenceComment(
    {
      ...titanRef,
      description: 'Mi comentario manual personalizado.',
    },
    'Titans'
  );
  assert.equal(untouched, 'Mi comentario manual personalizado.');

  // Empty character and architecture comments get specific Spanish descriptions
  const blankChar = buildAutoReferenceComment(
    {
      id: 'ref_blank_char',
      category: 'characters',
      role: 'character',
      name: 'Protagonista femenina',
      description: '   ',
      priority: 4,
      dataUrl: '/assets/example.jpg',
      fileName: 'protagonista_9_16.jpg',
      mimeType: 'image/jpeg',
      uploadedAt: 1700000000000,
      width: 900,
      height: 1600,
    },
    'Titans'
  );
  assert.match(blankChar, /Referencia 9:16 de personaje del universo "Titans"/i);

  const blankArch = buildAutoReferenceComment(
    {
      id: 'ref_blank_arch',
      category: 'architecture',
      role: 'architecture',
      name: 'Torre desierto',
      description: '',
      priority: 3,
      dataUrl: '/assets/arch.jpg',
      fileName: 'torre.jpg',
      mimeType: 'image/jpeg',
      uploadedAt: 1700000000000,
      width: 1600,
      height: 900,
    },
    'Titans'
  );
  assert.match(blankArch, /Referencia 16:9 arquitectónica del universo "Titans"/i);
});

test('Reference Studio Architecture Safeguards: grounds buildings in world environment without character studio backdrop, standing feet, or monolith/temple/scale DNA override when Image #2 is attached', () => {
  const project = createBlankProject('Titans', '', '', 'washed_desert_ligne_claire');
  project.visualDna.visualGenre = 'Sci-fi fantasy, monumental, grand-scale, timeless';
  project.visualDna.materialsAndTextures = 'Weathered bronze, clean white stone, woven fabrics';
  project.visualDna.architecturalLanguage =
    'Colossal sun-weathered stone monoliths, giant carved mechanical wheel reliefs, ancient temple eaves fused with heavy utilitarian sci-fi structures';
  project.visualDna.environmentalDesign =
    'Vast sunlit arid desert plateau with wind-carved rocky ridges and pale horizon haze';

  // 1. With Image #2 attached (archetype_variation): suppresses conflicting pagoda/monolith/scale/white-stone DNA and anchors on Image #2
  const archWithSourceDraft = autoFillReferenceFromProject(project, 'architecture', {
    hasSourceImage: true,
    subjectVariation: 'archetype_variation',
  });
  assert.equal(archWithSourceDraft.aspectControls.subjectVariation, 'archetype_variation');
  assert.equal(archWithSourceDraft.aspectControls.background, 'integrated_world');
  assert.equal(archWithSourceDraft.aspectControls.noBackgroundFixed, false);

  const compiledArchWithSource = compileLocalReferencePrompt(project, {
    category: 'architecture',
    aspectRatio: '16:9',
    angleOrFraming: archWithSourceDraft.angleOrFraming,
    subjectBrief: archWithSourceDraft.subjectBrief,
    variationMode: archWithSourceDraft.variationMode,
    inspirationItems: [
      {
        id: 'slot_master_1',
        name: 'Imagen Madre 16:9',
        dataUrl: '/assets/master_ref_washed.jpg',
        influenceType: 'lighting_color',
        note: 'Estilo lavado',
        source: 'library',
      },
      {
        id: 'src_arch_1',
        name: 'Puesto nómada en duna',
        dataUrl: '/assets/arch_ref.png',
        influenceType: 'form',
        note: 'Conservar escala pequeña de módulo con lona y antena sobre duna',
        source: 'upload',
      },
    ],
    aspectControls: archWithSourceDraft.aspectControls,
  });

  assert.match(compiledArchWithSource.englishPrompt, /STRICTLY STATIC STRUCTURE/i);
  assert.match(compiledArchWithSource.englishPrompt, /FAITHFUL ARCHETYPE VARIATION OF IMAGE #2/i);
  assert.match(compiledArchWithSource.englishPrompt, /Architectural Setting:/i);
  assert.match(compiledArchWithSource.englishPrompt, /Environment: Vast sunlit arid desert/i);
  assert.doesNotMatch(compiledArchWithSource.englishPrompt, /ancient temple eaves|mechanical wheel reliefs/i);
  assert.doesNotMatch(compiledArchWithSource.englishPrompt, /monumental, grand-scale|clean white stone/i);
  assert.doesNotMatch(compiledArchWithSource.englishPrompt, /STRICTLY NO BACKGROUND/i);
  assert.doesNotMatch(compiledArchWithSource.englishPrompt, /shadow under (the )?feet/i);
  assert.doesNotMatch(compiledArchWithSource.englishPrompt, /ZERO towers or buildings/i);
  assert.doesNotMatch(compiledArchWithSource.englishPrompt, /Full-body neutral stance/i);

  // 2. Without Image #2 attached: uses project's architecturalLanguage DNA cleanly
  const archNoSourceDraft = autoFillReferenceFromProject(project, 'architecture', {
    hasSourceImage: false,
  });
  const compiledArchNoSource = compileLocalReferencePrompt(project, {
    category: 'architecture',
    aspectRatio: '16:9',
    angleOrFraming: archNoSourceDraft.angleOrFraming,
    subjectBrief: archNoSourceDraft.subjectBrief,
    variationMode: archNoSourceDraft.variationMode,
    inspirationItems: [],
    aspectControls: archNoSourceDraft.aspectControls,
  });
  assert.match(compiledArchNoSource.englishPrompt, /Architecture: Colossal sun-weathered stone monoliths/i);

  // 3. Even if stale character framing or noBackgroundFixed leaks in, architecture stays grounded
  const staleLeakGuard = compileLocalReferencePrompt(project, {
    category: 'architecture',
    aspectRatio: '16:9',
    angleOrFraming: 'Cuerpo completo (ficha)',
    subjectBrief: 'Estación brutalista industrial sobre acantilado',
    variationMode: 'project_dna_fusion',
    inspirationItems: [],
    aspectControls: {
      ...archNoSourceDraft.aspectControls,
      noBackgroundFixed: true,
      background: 'clean_empty_horizon',
    },
  });

  assert.match(staleLeakGuard.englishPrompt, /Wide architectural and environmental establishing framing/i);
  assert.match(staleLeakGuard.englishPrompt, /Architectural Setting \(OPEN UNCLUTTERED HORIZON\):/i);
  assert.doesNotMatch(staleLeakGuard.englishPrompt, /STRICTLY NO BACKGROUND/i);
  assert.doesNotMatch(staleLeakGuard.englishPrompt, /contact shadow under feet/i);
  assert.doesNotMatch(staleLeakGuard.englishPrompt, /head-to-toe/i);

  // 4. Minimalista Moebius preset with open horizon suppresses pagoda/clockwork DNA and bans circular temple reliefs & industrial clutter
  const moebiusDraft = autoFillReferenceFromProject(project, 'architecture', {
    architectureStyle: 'moebius_minimalist',
    subjectVariation: 'subject_variation',
    hasSourceImage: false,
  });
  const compiledMoebius = compileLocalReferencePrompt(project, {
    category: 'architecture',
    aspectRatio: '16:9',
    angleOrFraming: moebiusDraft.angleOrFraming,
    subjectBrief: moebiusDraft.subjectBrief,
    variationMode: moebiusDraft.variationMode,
    inspirationItems: [],
    aspectControls: {
      ...moebiusDraft.aspectControls,
      architectureStyle: 'moebius_minimalist',
      background: 'no_background_structures',
      noBackgroundFixed: false,
    },
  });

  assert.match(compiledMoebius.englishPrompt, /MINIMALIST MOEBIUS ARCHITECTURAL LANGUAGE/i);
  assert.match(compiledMoebius.englishPrompt, /60-70% serene open sky and negative space/i);
  assert.match(compiledMoebius.englishPrompt, /ZERO ornate circular temple reliefs/i);
  assert.match(compiledMoebius.englishPrompt, /ZERO cluttered industrial pipes/i);
  assert.doesNotMatch(compiledMoebius.englishPrompt, /ancient temple eaves|mechanical wheel reliefs/i);

  // 5. preserve_subject with Image #2 attached strictly reproduces Image #2 even if a leftover architectureStyle preset is present
  const preserveDraft = autoFillReferenceFromProject(project, 'architecture', {
    architectureStyle: 'moebius_minimalist',
    subjectVariation: 'preserve_subject',
    hasSourceImage: true,
  });
  const compiledPreserve = compileLocalReferencePrompt(project, {
    category: 'architecture',
    aspectRatio: '9:16',
    angleOrFraming: preserveDraft.angleOrFraming,
    subjectBrief: preserveDraft.subjectBrief,
    variationMode: preserveDraft.variationMode,
    inspirationItems: [
      {
        id: 'src_nomad_pod',
        name: 'Refugio nómada',
        dataUrl: '/assets/nomad_pod.png',
        influenceType: 'form',
        note: 'Módulo con lona y antena sobre duna',
        source: 'upload',
      },
    ],
    aspectControls: {
      ...preserveDraft.aspectControls,
      architectureStyle: 'moebius_minimalist',
      subjectVariation: 'preserve_subject',
    },
  });

  assert.match(compiledPreserve.englishPrompt, /EXACT 1:1 SUBJECT & COMPOSITION ADAPTATION FROM IMAGE #2/i);
  assert.doesNotMatch(compiledPreserve.englishPrompt, /Architectural Style: MINIMALIST MOEBIUS/i);
  assert.doesNotMatch(compiledPreserve.englishPrompt, /monumental, grand-scale|clean white stone/i);

  // 6. Puesto nómada / refugio preset keeps intimate human-scale desert shelter and bans temples/monoliths
  const nomadDraft = autoFillReferenceFromProject(project, 'architecture', {
    architectureStyle: 'nomad_outpost',
    subjectVariation: 'subject_variation',
    hasSourceImage: false,
  });
  const compiledNomad = compileLocalReferencePrompt(project, {
    category: 'architecture',
    aspectRatio: '9:16',
    angleOrFraming: nomadDraft.angleOrFraming,
    subjectBrief: nomadDraft.subjectBrief,
    variationMode: nomadDraft.variationMode,
    inspirationItems: [],
    aspectControls: {
      ...nomadDraft.aspectControls,
      architectureStyle: 'nomad_outpost',
      background: 'no_background_structures',
      noBackgroundFixed: false,
    },
  });

  assert.match(compiledNomad.englishPrompt, /MODEST NOMADIC DESERT OUTPOST/i);
  assert.match(compiledNomad.englishPrompt, /ZERO colossal temples, ZERO stone monoliths/i);
  assert.doesNotMatch(compiledNomad.englishPrompt, /ancient temple eaves|mechanical wheel reliefs/i);
});

test('Nomad Outpost Reference, The Silent Covenant Native Style Isolation, and Character Reference Pipeline Continuity', () => {
  // 1. Approved 9:16 Nomad Outpost architecture reference helper
  const nomadRef = createNomadOutpostArchReference(1700000000000);
  assert.equal(nomadRef.id, 'ref_arch_nomad_outpost_9_16');
  assert.equal(nomadRef.category, 'architecture');
  assert.equal(nomadRef.role, 'architecture');
  assert.equal(nomadRef.dataUrl, '/assets/arch_nomad_outpost_9_16.jpg');
  assert.equal(nomadRef.width, 1530);
  assert.equal(nomadRef.height, 2720);
  assert.match(nomadRef.description, /módulo habitacional|lona crema|antena de radio/i);

  // 2. The Silent Covenant project generates architecture & characters in ITS OWN cinematic/monumental style (ZERO ligne-claire or washed-out pastel leak)
  const silentCovenant = createBlankProject('The Silent Covenant', '', '', 'blank_custom');
  silentCovenant.visualDna.artisticStyle =
    'Live-action epic 65mm sci-fi cinema still with naturalistic textures and atmospheric depth';
  silentCovenant.visualDna.visualGenre = 'Monumental sci-fi drama, grand-scale, timeless';
  silentCovenant.visualDna.architecturalLanguage =
    'Colossal carved white-stone monoliths, sacred bronze inlays, sweeping cyclopean arches';
  silentCovenant.visualDna.materialsAndTextures =
    'Aged oxidized bronze, carved alabaster limestone, heavy woven ceremonial wool';
  silentCovenant.visualDna.colorGrading =
    'Deep slate-shadow cinematic film grade with restrained warm gold highlights';
  silentCovenant.visualDna.lightingDirectionIntensity =
    'Dramatic low-angle golden hour raking light through atmospheric mist';
  silentCovenant.visualDna.characterDesign =
    'Solemn hooded emissary in layered dark slate wool robes and weathered bronze clasp';

  const scArchDraft = autoFillReferenceFromProject(silentCovenant, 'architecture', {
    hasSourceImage: false,
  });
  assert.equal(scArchDraft.aspectControls.colorTreatment, 'project_dna');
  assert.equal(scArchDraft.aspectControls.lighting, 'project_dna');
  assert.equal(scArchDraft.aspectControls.renderingStyle, 'project_dna');

  const scArchCompiled = compileLocalReferencePrompt(silentCovenant, {
    category: 'architecture',
    aspectRatio: '16:9',
    angleOrFraming: scArchDraft.angleOrFraming,
    subjectBrief: scArchDraft.subjectBrief,
    variationMode: scArchDraft.variationMode,
    inspirationItems: [],
    aspectControls: scArchDraft.aspectControls,
  });
  assert.match(scArchCompiled.englishPrompt, /Live-action epic 65mm sci-fi cinema/i);
  assert.match(scArchCompiled.englishPrompt, /Colossal carved white-stone monoliths/i);
  assert.doesNotMatch(scArchCompiled.englishPrompt, /ligne-claire|washed-out|sun-bleached/i);

  // With Image #2 in The Silent Covenant: adapts Image #2 into The Silent Covenant's own 65mm cinematic style without ligne-claire leak
  const scArchSourceDraft = autoFillReferenceFromProject(silentCovenant, 'architecture', {
    hasSourceImage: true,
    subjectVariation: 'preserve_subject',
  });
  const scArchSourceCompiled = compileLocalReferencePrompt(silentCovenant, {
    category: 'architecture',
    aspectRatio: '16:9',
    angleOrFraming: scArchSourceDraft.angleOrFraming,
    subjectBrief: scArchSourceDraft.subjectBrief,
    variationMode: scArchSourceDraft.variationMode,
    inspirationItems: [
      {
        id: 'slot_master_sc',
        name: 'Silent Covenant Master',
        dataUrl: '/assets/sc_master.jpg',
        influenceType: 'lighting_color',
        note: 'Tomar únicamente el estilo artístico, iluminación y paleta del proyecto',
        source: 'library',
      },
      {
        id: 'src_sc_arch',
        name: 'Monolith Gate',
        dataUrl: '/assets/sc_arch.jpg',
        influenceType: 'form',
        note: '',
        source: 'upload',
      },
    ],
    aspectControls: scArchSourceDraft.aspectControls,
  });
  assert.match(scArchSourceCompiled.englishPrompt, /Live-action epic 65mm sci-fi cinema/i);
  assert.match(scArchSourceCompiled.englishPrompt, /EXACT 1:1 SUBJECT & COMPOSITION ADAPTATION FROM IMAGE #2/i);
  assert.doesNotMatch(scArchSourceCompiled.englishPrompt, /ligne-claire|washed-out|sun-bleached/i);

  // Character reference in The Silent Covenant stays strictly in its own cinematic style with clean isolated studio backdrop
  const scCharDraft = autoFillReferenceFromProject(silentCovenant, 'characters', {
    hasSourceImage: true,
    subjectVariation: 'archetype_variation',
  });
  const scCharCompiled = compileLocalReferencePrompt(silentCovenant, {
    category: 'characters',
    aspectRatio: '9:16',
    angleOrFraming: scCharDraft.angleOrFraming,
    subjectBrief: scCharDraft.subjectBrief,
    variationMode: scCharDraft.variationMode,
    inspirationItems: [
      {
        id: 'src_sc_char',
        name: 'Emissary ref',
        dataUrl: '/assets/sc_char.jpg',
        influenceType: 'form',
        note: '',
        source: 'upload',
      },
    ],
    aspectControls: scCharDraft.aspectControls,
  });
  assert.match(scCharCompiled.englishPrompt, /Live-action epic 65mm sci-fi cinema/i);
  assert.match(scCharCompiled.englishPrompt, /STRICTLY NO BACKGROUND/i);
  assert.doesNotMatch(scCharCompiled.englishPrompt, /ligne-claire|washed-out|sun-bleached/i);

  // 3. Titans Characters pipeline remains 100% intact (human clean backdrop + closed helmet + robot_titan + biomech_colossus + scale figure)
  const titans = createBlankProject('Titans', '', '', 'washed_desert_ligne_claire');
  const charDefaults = createDefaultReferenceAspectControls('characters');
  assert.equal(charDefaults.noBackgroundFixed, true);
  assert.equal(charDefaults.characterSubjectType, 'human');

  const titansCharDraft = autoFillReferenceFromProject(titans, 'characters', {
    hasSourceImage: true,
    subjectVariation: 'preserve_subject',
    characterHeadgear: 'closed_helmet',
  });
  assert.equal(titansCharDraft.aspectRatio, '9:16');
  assert.equal(titansCharDraft.aspectControls.colorTreatment, 'sun_bleached_washed');
  assert.equal(titansCharDraft.aspectControls.renderingStyle, 'ligne_claire_fine');
  const titansCharCompiled = compileLocalReferencePrompt(titans, {
    category: 'characters',
    aspectRatio: '9:16',
    angleOrFraming: titansCharDraft.angleOrFraming,
    subjectBrief: titansCharDraft.subjectBrief,
    variationMode: titansCharDraft.variationMode,
    inspirationItems: [],
    aspectControls: titansCharDraft.aspectControls,
  });
  assert.match(titansCharCompiled.englishPrompt, /STRICTLY NO BACKGROUND/i);
  assert.match(titansCharCompiled.englishPrompt, /CLOSED OPAQUE HELMET/i);
  assert.match(titansCharCompiled.englishPrompt, /ligne-claire/i);
});

test('Rust & Soul Character-Scale Humanoid Robot Safeguard: preserves slender stylized robots from DNA/Image #2 without hijacking into colossal battle mecha', () => {
  const rustAndSoul = createBlankProject('Rust & Soul', '', '', 'blank_custom');
  rustAndSoul.visualDna.artisticStyle =
    'Expressive painterly stop-motion inspired concept illustration with raw ink edges and weathered textures';
  rustAndSoul.visualDna.characterDesign =
    'Weathered slender elongated humanoid robots in worn vintage tailored suits and coats, soulful melancholic eyes, rusted metal limbs';
  rustAndSoul.visualDna.materialsAndTextures =
    'Chipped oxidized tin, aged fabric, tarnished brass, worn leather shoes';

  // 1. Auto-detects robot_humanoid (NOT robot_titan) for Rust & Soul's characterDesign DNA
  const rsDraft = autoFillReferenceFromProject(rustAndSoul, 'characters', {
    hasSourceImage: false,
  });
  assert.equal(rsDraft.aspectControls.characterSubjectType, 'robot_humanoid');

  const rsCompiled = compileLocalReferencePrompt(rustAndSoul, {
    category: 'characters',
    aspectRatio: '9:16',
    angleOrFraming: rsDraft.angleOrFraming,
    subjectBrief: rsDraft.subjectBrief,
    variationMode: rsDraft.variationMode,
    inspirationItems: [],
    aspectControls: rsDraft.aspectControls,
  });
  assert.match(rsCompiled.englishPrompt, /Character-scale humanoid or stylized robot/i);
  assert.match(rsCompiled.englishPrompt, /Weathered slender elongated humanoid robots/i);
  assert.match(rsCompiled.englishPrompt, /NOT a bulky armored battle mecha/i);
  assert.doesNotMatch(rsCompiled.englishPrompt, /Colossal robotic titan/i);
  assert.doesNotMatch(rsCompiled.englishPrompt, /massive curved shoulder armor/i);

  // 2. Even if controls stayed 'human' with a bare "robot" mention in brief, auto-detection resolves to robot_humanoid (never colossal mecha)
  const rsWithSource = compileLocalReferencePrompt(rustAndSoul, {
    category: 'characters',
    aspectRatio: '9:16',
    angleOrFraming: rsDraft.angleOrFraming,
    subjectBrief: 'Robot delgado y alargado con traje rojo a rayas sosteniendo trompeta',
    variationMode: 'faithful_variation',
    inspirationItems: [
      {
        id: 'src_rs_band',
        name: 'Musician robot ref',
        dataUrl: '/assets/rs_band.png',
        influenceType: 'form',
        note: '',
        source: 'upload',
      },
    ],
    aspectControls: {
      ...createDefaultReferenceAspectControls('characters'),
      subjectVariation: 'preserve_subject',
    },
  });
  assert.match(rsWithSource.englishPrompt, /EXACT 1:1 CHARACTER-SCALE ROBOT/i);
  assert.match(rsWithSource.englishPrompt, /NOT a bulky armored battle mecha/i);
  assert.doesNotMatch(rsWithSource.englishPrompt, /Colossal robotic titan/i);

  // 3. Approved 9:16 Humanoid Nomad Robot extra character reference helper
  const extraRobotRef = createHumanoidRobotExtraReference(1700000000000);
  assert.equal(extraRobotRef.id, 'ref_humanoid_robot_extra_9_16');
  assert.equal(extraRobotRef.category, 'characters');
  assert.equal(extraRobotRef.role, 'character');
  assert.equal(extraRobotRef.dataUrl, '/assets/humanoid_robot_extra_ref_9_16.jpg');
  assert.equal(extraRobotRef.width, 1530);
  assert.equal(extraRobotRef.height, 2720);
  assert.match(extraRobotRef.description, /robot humanoide|visor horizontal|terracota/i);

  // 4. Approved 9:16 Ridge Relay Pod & Desert Settlement architecture reference helpers
  const ridgePodRef = createRidgeRelayPodArchReference(1700000000000);
  assert.equal(ridgePodRef.id, 'ref_arch_ridge_relay_pod_9_16');
  assert.equal(ridgePodRef.category, 'architecture');
  assert.equal(ridgePodRef.dataUrl, '/assets/arch_ridge_relay_pod_9_16.jpg');
  assert.equal(ridgePodRef.width, 1530);
  assert.equal(ridgePodRef.height, 2720);

  const settlementRef = createDesertSettlementArchReference(1700000000001);
  assert.equal(settlementRef.id, 'ref_arch_desert_settlement_9_16');
  assert.equal(settlementRef.category, 'architecture');
  assert.equal(settlementRef.dataUrl, '/assets/arch_desert_settlement_9_16.jpg');
  assert.equal(settlementRef.width, 1530);
  assert.equal(settlementRef.height, 2720);
});

test('Architecture Inhabited Relic Safeguard: preserves buried giant robot hand anatomy without NOT-a-robot or no-stray-hands bans', () => {
  const titans = createBlankProject('Titans', '', '', 'washed_desert_ligne_claire');

  // 1. Explicit inhabited_relic style preset with Image #2 + preserve_subject
  const relicDraft = autoFillReferenceFromProject(titans, 'architecture', {
    architectureStyle: 'inhabited_relic',
    subjectVariation: 'preserve_subject',
    hasSourceImage: true,
  });
  const compiledRelic = compileLocalReferencePrompt(titans, {
    category: 'architecture',
    aspectRatio: '9:16',
    angleOrFraming: relicDraft.angleOrFraming,
    subjectBrief:
      'Mano gigante de robot enterrada en la arena habilitada para vivir con lonas y viviendas improvisadas entre los dedos',
    variationMode: 'faithful_variation',
    inspirationItems: [
      {
        id: 'slot_master_1',
        name: 'Imagen Madre 16:9',
        dataUrl: '/assets/master_ref_washed.jpg',
        influenceType: 'lighting_color',
        note: 'Estilo de línea clara y color lavado',
        source: 'library',
      },
      {
        id: 'src_giant_hand',
        name: 'Mano gigante enterrada',
        dataUrl: '/assets/giant_hand.png',
        influenceType: 'form',
        note: '',
        source: 'upload',
      },
    ],
    aspectControls: {
      ...relicDraft.aspectControls,
      architectureStyle: 'inhabited_relic',
      subjectVariation: 'preserve_subject',
    },
  });

  assert.match(compiledRelic.englishPrompt, /INHABITED COLOSSAL TITAN \/ ROBOT RELIC ARCHITECTURE/i);
  assert.match(compiledRelic.englishPrompt, /giant articulated robotic fingers/i);
  assert.match(compiledRelic.englishPrompt, /NEVER replace the giant buried robot hand/i);
  assert.doesNotMatch(compiledRelic.englishPrompt, /NOT a robot\/mecha|ZERO legs or anthropomorphic limbs/i);
  assert.doesNotMatch(compiledRelic.englishPrompt, /no stray hands/i);

  // 2. Even with default 'auto' style, mentioning "mano gigante de robot enterrada" triggers inhabited-relic framing without anti-hand/anti-robot bans
  const autoRelic = compileLocalReferencePrompt(titans, {
    category: 'architecture',
    aspectRatio: '9:16',
    angleOrFraming: relicDraft.angleOrFraming,
    subjectBrief: 'Mantener la mano gigante de robot enterrada en la arena como arquitectura habitada',
    variationMode: 'project_dna_fusion',
    inspirationItems: [
      {
        id: 'src_giant_hand_2',
        name: 'Mano robot',
        dataUrl: '/assets/giant_hand.png',
        influenceType: 'form',
        note: '',
        source: 'upload',
      },
    ],
    aspectControls: {
      ...createDefaultReferenceAspectControls('architecture'),
      architectureStyle: 'auto',
      subjectVariation: 'archetype_variation',
    },
  });

  assert.match(autoRelic.englishPrompt, /Exterior inhabited colossal-relic architectural reference/i);
  assert.doesNotMatch(autoRelic.englishPrompt, /NOT a robot\/mecha|no stray hands/i);
});

test('Approved 5 Architecture References Batch (Skull City, Modular Station, Robot Hand Settlement, Wheel Fortress, Suspended Megablock)', () => {
  const batch = [
    {
      ref: createSkullCityArchReference(1700000000000),
      id: 'ref_arch_skull_city_megastructure_9_16',
      dataUrl: '/assets/arch_skull_city_megastructure_9_16.jpg',
      descRegex: /cráneo titánico|mar de nubes|metrópolis/i,
    },
    {
      ref: createDesertModularStationArchReference(1700000000001),
      id: 'ref_arch_desert_modular_station_9_16',
      dataUrl: '/assets/arch_desert_modular_station_9_16.jpg',
      descRegex: /estación de relevo modular|toldo de lona|antenas/i,
    },
    {
      ref: createRobotHandSettlementArchReference(1700000000002),
      id: 'ref_arch_robot_hand_settlement_9_16',
      dataUrl: '/assets/arch_robot_hand_settlement_9_16.jpg',
      descRegex: /mano robótica articulada|cinco dedos|asentamiento nómada/i,
    },
    {
      ref: createWheelMonolithFortressArchReference(1700000000003),
      id: 'ref_arch_wheel_monolith_fortress_9_16',
      dataUrl: '/assets/arch_wheel_monolith_fortress_9_16.jpg',
      descRegex: /torres gemelas monolíticas|rueda mecánica|pabellones/i,
    },
    {
      ref: createSuspendedMegablockArchReference(1700000000004),
      id: 'ref_arch_suspended_megablock_bridge_9_16',
      dataUrl: '/assets/arch_suspended_megablock_bridge_9_16.jpg',
      descRegex: /megabloque vertical|puente de celosía|pasarela colgante/i,
    },
  ];

  for (const item of batch) {
    assert.equal(item.ref.id, item.id);
    assert.equal(item.ref.category, 'architecture');
    assert.equal(item.ref.role, 'architecture');
    assert.equal(item.ref.dataUrl, item.dataUrl);
    assert.equal(item.ref.width, 1530);
    assert.equal(item.ref.height, 2720);
    assert.match(item.ref.description, item.descRegex);
  }
});

test('Interiors Image #2 Fidelity Safeguard: preserves tented market/set decor without leaking Titans stone hall, carved wheel, or pagoda DNA', () => {
  const titans = createBlankProject('Titans', '', '', 'washed_desert_ligne_claire');

  // 1. Default interiors controls prioritize faithful adaptation and keep lived-in people
  const defaults = createDefaultReferenceAspectControls('interiors');
  assert.equal(defaults.subjectVariation, 'preserve_subject');
  assert.equal(defaults.interiorAngle, 'match_source');
  assert.equal(defaults.cleanliness.includes('no_extra_people'), false);

  // 2. With Image #2 (e.g. high-angle sunlit tented bazaar/marketplace), strictly adapts Image #2 and suppresses Titans monolith/wheel/temple DNA
  const intDraft = autoFillReferenceFromProject(titans, 'interiors', {
    hasSourceImage: true,
    subjectVariation: 'preserve_subject',
  });
  const compiledIntWithSource = compileLocalReferencePrompt(titans, {
    category: 'interiors',
    aspectRatio: '9:16',
    angleOrFraming: intDraft.angleOrFraming,
    subjectBrief: intDraft.subjectBrief,
    variationMode: intDraft.variationMode,
    inspirationItems: [
      {
        id: 'slot_master_1',
        name: 'Imagen Madre 16:9',
        dataUrl: '/assets/master_ref_washed.jpg',
        influenceType: 'lighting_color',
        note: 'Estilo de línea clara y color lavado solar',
        source: 'library',
      },
      {
        id: 'src_bazaar_1',
        name: 'Mercado con lonas',
        dataUrl: '/assets/bazaar.png',
        influenceType: 'form',
        note: '',
        source: 'upload',
      },
    ],
    aspectControls: {
      ...intDraft.aspectControls,
      interiorAngle: 'match_source',
    },
  });

  assert.match(compiledIntWithSource.englishPrompt, /CRITICAL 1:1 SET-DECOR FIDELITY RULE/i);
  assert.match(
    compiledIntWithSource.englishPrompt,
    /EXACT 1:1 INTERIOR \/ SET & COMPOSITION ADAPTATION FROM IMAGE #2/i
  );
  assert.match(compiledIntWithSource.englishPrompt, /Preserve the exact camera angle/i);
  assert.doesNotMatch(
    compiledIntWithSource.englishPrompt,
    /Architecture: Colossal sun-weathered stone monoliths/i
  );
  assert.doesNotMatch(
    compiledIntWithSource.englishPrompt,
    /World\/Era:.*monumental|grand-scale/i
  );

  // 3. In archetype_variation with different views (right_angle, left_angle, wide_interior, architectural_detail), each view produces a distinct camera-repositioning prompt and NEVER locks 1:1 composition
  const angleChecks = [
    { angle: 'right_angle' as const, pattern: /NEW CAMERA POSITION FROM THE RIGHT SIDE/i },
    { angle: 'left_angle' as const, pattern: /NEW CAMERA POSITION FROM THE LEFT SIDE/i },
    { angle: 'wide_interior' as const, pattern: /NEW WIDE ESTABLISHING CAMERA POSITION/i },
    { angle: 'architectural_detail' as const, pattern: /NEW INTIMATE CLOSE-UP \/ MEDIUM-CLOSE CAMERA POSITION/i },
  ];
  const seenPrompts = new Set<string>();
  for (const check of angleChecks) {
    const varDraft = autoFillReferenceFromProject(titans, 'interiors', {
      hasSourceImage: true,
      subjectVariation: 'archetype_variation',
      interiorAngle: check.angle,
    });
    const compiledVar = compileLocalReferencePrompt(titans, {
      category: 'interiors',
      aspectRatio: '9:16',
      angleOrFraming: varDraft.angleOrFraming,
      subjectBrief: varDraft.subjectBrief,
      variationMode: varDraft.variationMode,
      inspirationItems: [
        {
          id: 'slot_master_1',
          name: 'Imagen Madre 16:9',
          dataUrl: '/assets/master_ref_washed.jpg',
          influenceType: 'lighting_color',
          note: 'Estilo de línea clara y color lavado solar',
          source: 'library',
        },
        {
          id: 'src_plaza_1',
          name: 'Plaza interior futurista',
          dataUrl: '/assets/plaza.png',
          influenceType: 'trend',
          note: '',
          source: 'upload',
        },
      ],
      aspectControls: varDraft.aspectControls,
    });
    assert.match(compiledVar.englishPrompt, /CRITICAL CAMERA REPOSITIONING RULE/i);
    assert.match(compiledVar.englishPrompt, check.pattern);
    assert.doesNotMatch(compiledVar.englishPrompt, /CRITICAL 1:1 SET-DECOR FIDELITY RULE/i);
    assert.doesNotMatch(compiledVar.englishPrompt, /anchored directly to Image #2/i);
    assert.doesNotMatch(compiledVar.englishPrompt, /Architecture: Colossal sun-weathered stone monoliths/i);
    seenPrompts.add(compiledVar.englishPrompt);
  }
  assert.equal(seenPrompts.size, angleChecks.length);

  // 4. Without Image #2 attached, interiors still uses project architecturalLanguage DNA cleanly
  const intNoSourceDraft = autoFillReferenceFromProject(titans, 'interiors', {
    hasSourceImage: false,
  });
  const compiledIntNoSource = compileLocalReferencePrompt(titans, {
    category: 'interiors',
    aspectRatio: '16:9',
    angleOrFraming: intNoSourceDraft.angleOrFraming,
    subjectBrief: intNoSourceDraft.subjectBrief,
    variationMode: intNoSourceDraft.variationMode,
    inspirationItems: [],
    aspectControls: intNoSourceDraft.aspectControls,
  });
  assert.match(compiledIntNoSource.englishPrompt, /Architecture: Colossal sun-weathered stone monoliths/i);
});

test('Natural Cave Interior Safeguard & Gemini Style-Only Context Filter: prevents Titans fortress/wheel/mecha architecture leak into cave interiors', () => {
  const titans = createBlankProject('Titans', '', '', 'washed_desert_ligne_claire');

  // 1. Local compiler with Spanish "plano interno a una cueva" (even WITHOUT Image #2) suppresses monolith/wheel/pagoda architecturalLanguage
  const compiledCaveLocal = compileLocalReferencePrompt(titans, {
    category: 'interiors',
    aspectRatio: '9:16',
    angleOrFraming: 'Plano general arquitectónico / entorno completo',
    subjectBrief: 'Plano interno a una cueva oscura con cráneos antiguos',
    variationMode: 'project_dna_fusion',
    inspirationItems: [],
    aspectControls: {
      ...createDefaultReferenceAspectControls('interiors'),
      interiorAngle: 'wide_interior',
    },
  });

  assert.match(compiledCaveLocal.englishPrompt, /STRICTLY A NATURAL ROCK CAVE INTERIOR/i);
  assert.match(compiledCaveLocal.englishPrompt, /deep natural subterranean rock cave \/ cavern interior/i);
  assert.doesNotMatch(
    compiledCaveLocal.englishPrompt,
    /Architecture: Colossal sun-weathered stone monoliths/i
  );
  assert.doesNotMatch(
    compiledCaveLocal.englishPrompt,
    /World\/Era:.*monumental|grand-scale/i
  );

  // 2. Gemini client projectContext filter strips architecturalLanguage, characterDesign, environmentalDesign, and existingRefNames for interiors with Image #2 or cave brief
  const { projectContext } = buildProjectAiContext(titans, null);
  const filteredForCave = buildReferencePromptProjectContext(projectContext, {
    category: 'interiors',
    categoryLabelEs: 'Decorado interior',
    role: 'architecture',
    subjectBrief: 'Plano interno a una cueva',
    angleOrFraming: 'Plano general arquitectónico / entorno completo',
    aspectRatio: '9:16',
    variationMode: 'faithful_variation',
    inspirationImages: [
      {
        name: 'Imagen Madre 16:9',
        influenceType: 'lighting_color',
        influenceLabelEs: 'lighting_color',
        dataUrl: '/assets/master_ref_washed.jpg',
      },
      {
        name: 'Cueva referencia',
        influenceType: 'form',
        influenceLabelEs: 'form',
        dataUrl: 'data:image/jpeg;base64,AAA',
      },
    ],
  });

  assert.equal(filteredForCave.visualDna.architecturalLanguage, '');
  assert.equal(filteredForCave.visualDna.characterDesign, '');
  assert.equal(filteredForCave.visualDna.environmentalDesign, '');
  assert.equal(filteredForCave.existingRefNames.length, 0);
  assert.ok(filteredForCave.visualDna.artisticStyle.length > 0);
  assert.ok(filteredForCave.visualDna.colorGrading.length > 0);

  // 3. 1-click 'natural_cave' interiorSpaceType preset works even with empty custom brief
  const cavePresetDraft = autoFillReferenceFromProject(titans, 'interiors', {
    hasSourceImage: false,
    interiorSpaceType: 'natural_cave',
  });
  const compiledCavePreset = compileLocalReferencePrompt(titans, {
    category: 'interiors',
    aspectRatio: '9:16',
    angleOrFraming: cavePresetDraft.angleOrFraming,
    subjectBrief: cavePresetDraft.subjectBrief,
    variationMode: cavePresetDraft.variationMode,
    inspirationItems: [],
    aspectControls: cavePresetDraft.aspectControls,
  });
  assert.match(compiledCavePreset.englishPrompt, /Interior Space Type: NATURAL SUBTERRANEAN ROCK CAVE/i);
  assert.match(compiledCavePreset.englishPrompt, /STRICTLY A NATURAL ROCK CAVE INTERIOR/i);
  assert.doesNotMatch(
    compiledCavePreset.englishPrompt,
    /Architecture: Colossal sun-weathered stone monoliths/i
  );
});

test('Approved 9:16 interior set-decor references: all 5 Titans interior helpers register under interiors with valid metadata', () => {
  const refs = [
    {
      ref: createMechanicalShaftOculusInteriorReference(1700000001),
      id: 'ref_int_mechanical_shaft_oculus_9_16',
      dataUrl: '/assets/int_mechanical_shaft_oculus_9_16.jpg',
      descPattern: /pozo mec[aá]nico circular|tejas terracota|[oó]culo/i,
    },
    {
      ref: createTentedNomadBazaarInteriorReference(1700000002),
      id: 'ref_int_tented_nomad_bazaar_9_16',
      dataUrl: '/assets/int_tented_nomad_bazaar_9_16.jpg',
      descPattern: /bazar|lonas crema|melones/i,
    },
    {
      ref: createCircularCushionLoungeInteriorReference(1700000003),
      id: 'ref_int_circular_cushion_lounge_9_16',
      dataUrl: '/assets/int_circular_cushion_lounge_9_16.jpg',
      descPattern: /sal[oó]n circular|cojines terracota|perro rob[oó]tico/i,
    },
    {
      ref: createSkullCavernSanctuaryInteriorReference(1700000004),
      id: 'ref_int_skull_cavern_sanctuary_9_16',
      dataUrl: '/assets/int_skull_cavern_sanctuary_9_16.jpg',
      descPattern: /caverna natural|cr[aá]neos antiguos|portal monol[ií]tico/i,
    },
    {
      ref: createSemicircularCraneHangarInteriorReference(1700000005),
      id: 'ref_int_semicircular_crane_hangar_9_16',
      dataUrl: '/assets/int_semicircular_crane_hangar_9_16.jpg',
      descPattern: /hangar monumental semicircular|gr[uú]a articulada|puente curvo/i,
    },
  ];

  for (const item of refs) {
    assert.equal(item.ref.id, item.id);
    assert.equal(item.ref.category, 'interiors');
    assert.equal(item.ref.role, 'architecture');
    assert.equal(item.ref.dataUrl, item.dataUrl);
    assert.equal(item.ref.mimeType, 'image/jpeg');
    assert.equal(item.ref.width, 1530);
    assert.equal(item.ref.height, 2720);
    assert.equal(item.ref.sourceFramingTag, 'wide_shot');
    assert.match(item.ref.name, /^Interior — .+\(9:16\)$/);
    assert.match(item.ref.description, item.descPattern);
  }
});

test('Ambiance vs Narrative separation: persists productionType and emits anti-clone mood-only reference anchor for Ambiance projects', () => {
  const narrativeProj = createBlankProject('The Silent Covenant', '', '', 'blank_custom');
  assert.equal(narrativeProj.productionType, 'narrative');

  const ambianceProj = createBlankProject(
    'Moonlit Ocean Ambiance',
    'Contemplative night sea',
    'Peaceful lunar ocean sensations',
    'blank_custom',
    'ambiance'
  );
  assert.equal(ambianceProj.productionType, 'ambiance');

  const seedRef = {
    id: 'ref_seed_moon',
    category: 'atmosphere' as const,
    role: 'aesthetic' as const,
    name: 'Atmósfera semilla 1 — Luna sobre el mar',
    description: 'Color palette and nocturnal mood only',
    priority: 3 as const,
    dataUrl: 'data:image/jpeg;base64,AAA',
    fileName: 'moon.jpg',
    mimeType: 'image/jpeg',
    uploadedAt: 1700000000,
  };

  ambianceProj.references = [seedRef];
  narrativeProj.references = [seedRef];

  const ambianceScene: Scene = {
    ...createNewScene(5, [seedRef.id]),
    name: 'Boya solitaria en mar abierto',
    locationAndEnvironment: 'Open dark midnight sea with gentle swells far from shore',
    subjectAction: 'A weathered maritime buoy gently bobbing in silver moonlight ripples',
    shotSize: 'medium_shot',
    selectedReferenceIds: [seedRef.id],
  };

  const narrativeScene: Scene = {
    ...createNewScene(5, [seedRef.id]),
    name: 'Llanura de piedra',
    locationAndEnvironment: 'Ancient stone valley at dusk',
    subjectAction: 'Wind drifting across monoliths',
    shotSize: 'wide_shot',
    selectedReferenceIds: [seedRef.id],
  };

  const ambResult = runAdaptivePromptEngine(ambianceProj, ambianceScene);
  assert.match(
    ambResult.optimizedPrompt,
    /strictly as a color palette, lighting, and atmospheric mood guide/i
  );
  assert.match(
    ambResult.optimizedPrompt,
    /entirely new location, subject, and fresh composition/i
  );
  assert.match(
    ambResult.optimizedPrompt,
    /no copy of reference image layout or exact composition/i
  );

  const narResult = runAdaptivePromptEngine(narrativeProj, narrativeScene);
  assert.doesNotMatch(
    narResult.optimizedPrompt,
    /strictly as a color palette, lighting, and atmospheric mood guide/i
  );
  assert.doesNotMatch(
    narResult.optimizedPrompt,
    /no copy of reference image layout or exact composition/i
  );
});

test('128. SEO Intelligence covers YouTube, TikTok, and Instagram rules and audits compliance deterministically', () => {
  assert.equal(SEO_PLATFORM_GUIDELINES.youtube.titleHardMax, 100);
  assert.equal(SEO_PLATFORM_GUIDELINES.youtube.tagsCharMax, 500);
  assert.equal(SEO_PLATFORM_GUIDELINES.tiktok.hashtagMax, 5);
  assert.equal(SEO_PLATFORM_GUIDELINES.instagram.aboveTheFoldChars, 125);

  const ambianceProj = createBlankProject(
    'Moonlit Ocean Ambiance',
    'Atmósfera nocturna frente al océano bajo la luna llena',
    'Experiencia visual relajante',
    'ambiance'
  );
  ambianceProj.scenes[0].aspectRatio = '16:9';
  assert.equal(resolveEffectiveSeoFormat('youtube', ambianceProj, 'auto'), 'long');
  assert.equal(resolveEffectiveSeoFormat('tiktok', ambianceProj, 'auto'), 'short');
  assert.equal(resolveEffectiveSeoFormat('instagram', ambianceProj, 'auto'), 'reel');

  const compliantYoutube = {
    platform: 'youtube' as const,
    language: 'es' as const,
    formatMode: 'long' as const,
    generatedAt: Date.now(),
    primaryKeyword: 'oceano nocturno 4K',
    secondaryKeywords: ['ambiente relajante', 'olas bajo la luna'],
    titleOptions: [
      'Océano Nocturno 4K Bajo la Luna — Ambiente Relajante para Dormir',
      'Olas del Océano Nocturno 4K: Calma Profunda y Cielo Estrellado',
      'Ambiente de Océano Nocturno 4K para Estudiar y Descansar',
    ],
    selectedTitle: 'Océano Nocturno 4K Bajo la Luna — Ambiente Relajante para Dormir',
    hookText: 'Respira y entra en un océano nocturno 4K iluminado por la luna llena.',
    descriptionOrCaption:
      'Sumérgete en este océano nocturno 4K con olas tranquilas bajo una luna plateada. Diseñado como experiencia visual inmersiva para estudiar, leer, meditar o desconectar al final del día sin distracciones. Explora distintas perspectivas del mar, reflejos en el agua y horizontes calmos.',
    hashtags: ['#OceanoNocturno', '#Ambiance4K', '#Relajacion', '#MarDeNoche'],
    tags: [
      'oceano nocturno 4k',
      'ambiente relajante mar',
      'olas de noche para dormir',
      'ambiance visual 4k',
      'paisaje nocturno luna',
      'fondo relajante estudiar',
    ],
    thumbnailOrCoverText: 'CALMA NOCTURNA 4K',
    pinnedCommentOrCta: '¿Desde qué ciudad estás descansando con estas olas esta noche?',
    altTextOrAccessibility:
      'Luna llena plateada reflejándose sobre un océano nocturno tranquilo en atmósfera azul profunda.',
    algorithmStrategyNotesEs: ['Usa la miniatura sin texto redundante.'],
  };

  const ytChecks = evaluateSeoPackageCompliance(compliantYoutube);
  assert.equal(
    ytChecks.every((c) => c.status === 'ok'),
    true,
    `Expected all YouTube compliance checks to pass, got: ${JSON.stringify(ytChecks)}`
  );

  // Flag TikTok generic spam hashtags (#fyp) & missing keyword alignment
  const badTikTok = {
    ...compliantYoutube,
    platform: 'tiktok' as const,
    formatMode: 'short' as const,
    selectedTitle: 'Video corto',
    hashtags: parseHashtagInput('#fyp #viral #mar'),
    altTextOrAccessibility: 'Mar',
  };
  const ttChecks = evaluateSeoPackageCompliance(badTikTok);
  const hashtagCheck = ttChecks.find((c) => c.id === 'hashtags_discipline');
  const keywordCheck = ttChecks.find((c) => c.id === 'primary_keyword_alignment');
  assert.equal(hashtagCheck?.status, 'warning');
  assert.equal(keywordCheck?.status, 'warning');

  const fullCopy = formatFullSeoCopyText(compliantYoutube);
  assert.match(fullCopy, /YOUTUBE/i);
  assert.match(fullCopy, /#OceanoNocturno/);
  assert.match(fullCopy, /CALMA NOCTURNA 4K/);

  // Verify real mobile app field mapping
  assert.equal(SEO_PLATFORM_GUIDELINES.youtube.hasDedicatedTagsField, true);
  assert.equal(SEO_PLATFORM_GUIDELINES.tiktok.hasDedicatedTagsField, false);
  assert.equal(SEO_PLATFORM_GUIDELINES.tiktok.hasAltTextField, true);
  assert.equal(SEO_PLATFORM_GUIDELINES.instagram.hasAltTextField, false);
  assert.equal(SEO_PLATFORM_GUIDELINES.instagram.hasInstagramTopicsField, true);
  assert.equal(SEO_PLATFORM_GUIDELINES.instagram.hasAudioRenameField, true);

  // Verify Instagram Reels combined ready-to-paste description + Topics & Audio check
  const compliantInstagram = {
    ...compliantYoutube,
    platform: 'instagram' as const,
    formatMode: 'reel' as const,
    selectedTitle: 'Océano nocturno 4K bajo la luna llena para desconectar',
    descriptionOrCaption:
      'Respira profundo frente a este océano nocturno 4K con reflejos plateados y calma absoluta. Guárdalo para tus noches de descanso o envíaselo a quien necesite una pausa hoy.',
    instagramTopics: ['Arte digital', 'Naturaleza y paisajes', 'Relajación y bienestar'],
    audioTitle: 'Océano Nocturno 4K — Invisible Pixel Studio',
  };
  const igReady = buildReadyToPasteDescription(compliantInstagram);
  assert.match(igReady, /^Océano nocturno 4K bajo la luna llena/);
  assert.match(igReady, /#OceanoNocturno/);
  const igChecks = evaluateSeoPackageCompliance(compliantInstagram);
  assert.equal(
    igChecks.every((c) => c.status === 'ok'),
    true,
    `Expected all Instagram Reels checks to pass, got: ${JSON.stringify(igChecks)}`
  );
});

test('129. Directed single-scene regeneration updates Scene Director fields AND synchronizes Animation Director fields and prompts', () => {
  const proj = createBlankProject(
    'Océano Lunar Ambiance',
    'Atmósfera nocturna frente al océano bajo luz lunar',
    'Experiencia sensorial nocturna',
    'ambiance'
  );
  const originalScene = proj.scenes[0];
  originalScene.isPromptManuallyEdited = true;
  originalScene.animation.isPromptManuallyEdited = true;
  originalScene.animation.cameraMovement = 'static';
  originalScene.animation.environmentalMovement = 'old stale motion';

  const brief = 'Toma baja de una boya oxidada flotando en las olas nocturnas bajo la luna llena';
  const updated = applyGeneratedSceneBlueprint(
    proj,
    originalScene,
    {
      summaryEs: 'Escena de boya nocturna y movimiento de olas sincronizado.',
      name: 'Boya solitaria bajo la luna',
      narrativeDescription:
        'A weathered maritime buoy gently bobs across dark moonlit ocean swells far from shore.',
      charactersInvolved: 'None — uninhabited atmospheric ambiance shot',
      locationAndEnvironment:
        'Open dark midnight sea with silver moonlight reflections and distant misty horizon',
      subjectAction:
        'Weathered metal buoy rocking slowly with the rhythm of rolling dark waves',
      shotSize: 'medium_close_up',
      focalLength: '85mm',
      cameraAngle: 'Low angle just above waterline',
      depthOfField: 'Shallow depth of field',
      composition:
        'Off-center weathered buoy in lower left third with shimmering silver moonlit wake stretching toward misty horizon',
      lighting:
        'Cool silver moonlight rim lighting wet metal surfaces against deep indigo shadows',
      negativeInstructions:
        'do not replicate the exact composition or layout of the reference image, no overlaid text, no watermarks',
      durationSeconds: 6,
      animation: {
        cameraMovement: 'dolly_in',
        intensity: 'subtle',
        durationSeconds: 6,
        cameraNotes: 'Slow hypnotic dolly-in skimming slightly above the dark swells.',
        subjectMovement: 'Buoy rocks gently on rolling ocean swells with subtle metallic sway.',
        environmentalMovement:
          'Dark waves ripple with silver moonlight reflections and faint sea mist drifting across the horizon.',
        motionRestrictions: 'No sudden camera jumps, no unnatural water warping, keep horizon level.',
      },
    },
    brief
  );

  assert.equal(updated.id, originalScene.id);
  assert.equal(updated.number, originalScene.number);
  assert.equal(updated.customDirectionBrief, brief);
  assert.equal(updated.name, 'Boya solitaria bajo la luna');
  assert.equal(updated.shotSize, 'medium_close_up');
  assert.equal(updated.focalLength, '85mm');
  assert.equal(updated.durationSeconds, 6);
  assert.equal(updated.isPromptManuallyEdited, false);
  assert.match(updated.generatedPrompt, /buoy|moonlit/i);

  // Verify Animation Director is fully synchronized
  assert.equal(updated.animation.cameraMovement, 'dolly_in');
  assert.equal(updated.animation.intensity, 'subtle');
  assert.equal(updated.animation.durationSeconds, 6);
  assert.match(updated.animation.subjectMovement, /buoy rocks gently/i);
  assert.match(updated.animation.environmentalMovement, /silver moonlight reflections/i);
  assert.equal(updated.animation.isPromptManuallyEdited, false);
  assert.ok(updated.animation.generatedPrompt.length > 20);
  assert.match(updated.animation.generatedPrompt, /buoy|waves|dolly/i);
});

test('130. Ambiance-only Scene 00 represents original reference image, stays exempt from anti-clone, and never affects Narrative projects', () => {
  // 1. Blank Ambiance project initializes the 9-scene Director Master Template (00..08), whereas Narrative starts ONLY with Scene 01
  const ambianceProj = createBlankProject(
    'Bar Costero Nocturno',
    'Bar minimalista junto al mar bajo la luna',
    'Atmósfera sensorial de playa nocturna',
    'blank_custom',
    'ambiance'
  );
  assert.deepEqual(
    ambianceProj.scenes.map((s) => s.number),
    [0, 1, 2, 3, 4, 5, 6, 7, 8]
  );
  assert.equal(ambianceProj.scenes[0].name, 'Imagen de referencia original (Loop fijo)');

  const narrativeProj = createBlankProject(
    'The Silent Covenant',
    'Epopeia narrativa',
    'Arco dramático continuo',
    'blank_custom',
    'narrative'
  );
  assert.deepEqual(
    narrativeProj.scenes.map((s) => s.number),
    [1]
  );

  // 2. createAmbianceReferenceSceneZero pre-attaches primary reference & approved version
  const primaryRef = {
    id: 'ref_seed_bar',
    category: 'atmosphere' as const,
    role: 'aesthetic' as const,
    name: 'Atmósfera semilla 1 — Bar frente al mar',
    description: 'Referencia original de atmósfera costera nocturna',
    priority: 3 as const,
    dataUrl: 'data:image/jpeg;base64,BAR_REF_DATA',
    fileName: 'bar_mar.jpg',
    mimeType: 'image/jpeg',
    uploadedAt: 1700000000,
  };
  const sceneZero = createAmbianceReferenceSceneZero({
    primaryReference: primaryRef,
    aspectRatio: '16:9',
    projectDescription: ambianceProj.description,
  });
  assert.equal(sceneZero.number, 0);
  assert.equal(sceneZero.name, 'Imagen de referencia original (Loop fijo)');
  assert.deepEqual(sceneZero.selectedReferenceIds, [primaryRef.id]);
  assert.equal(sceneZero.status, 'approved');
  assert.equal(sceneZero.versions.length, 1);
  assert.equal(sceneZero.versions[0].dataUrl, primaryRef.dataUrl);
  assert.equal(sceneZero.activeVersionId, sceneZero.versions[0].id);
  assert.equal(sceneZero.referenceControls?.[primaryRef.id]?.role, 'composition_framing');

  // 3. renumberProjectScenes preserves 0 at index 0 for Ambiance, but always numbers 1..N for Narrative
  const s1 = createNewScene(5, []);
  const s2 = createNewScene(9, []);
  const renumberedAmbiance = renumberProjectScenes([s1, sceneZero, s2], 'ambiance');
  assert.deepEqual(
    renumberedAmbiance.map((s) => s.number),
    [0, 1, 2]
  );
  assert.equal(renumberedAmbiance[0].id, sceneZero.id);

  const renumberedNarrative = renumberProjectScenes([sceneZero, s1, s2], 'narrative');
  assert.deepEqual(
    renumberedNarrative.map((s) => s.number),
    [1, 2, 3]
  );

  // 4. ensureAmbianceSceneZero adds Scene 00 to legacy Ambiance project, and is a no-op on Narrative
  const legacyAmbiance: Project = {
    ...ambianceProj,
    references: [primaryRef],
    scenes: [createNewScene(1, []), createNewScene(2, [])],
  };
  const ensuredAmbiance = ensureAmbianceSceneZero(legacyAmbiance, '16:9');
  assert.deepEqual(
    ensuredAmbiance.scenes.map((s) => s.number),
    [0, 1, 2]
  );
  assert.equal(ensuredAmbiance.scenes[0].versions[0]?.dataUrl, primaryRef.dataUrl);

  const ensuredNarrative = ensureAmbianceSceneZero(narrativeProj);
  assert.deepEqual(
    ensuredNarrative.scenes.map((s) => s.number),
    [1]
  );

  // 5. Prompt Engine exempts Ambiance Scene 00 from anti-clone while applying slot-aware policies on 01 (detail) and 04 (DNA mood-only)
  const sceneOne: Scene = {
    ...createNewScene(1, [primaryRef.id]),
    name: 'Detalle de cóctel con hielo',
    locationAndEnvironment: 'Wooden counter edge overlooking dark moonlit waves',
    subjectAction: 'Close-up of condensation beads sliding down a chilled cocktail glass',
    shotSize: 'close_up',
    selectedReferenceIds: [primaryRef.id],
  };
  const sceneFour: Scene = {
    ...createNewScene(4, [primaryRef.id]),
    name: 'Contrapicado del cielo nocturno',
    locationAndEnvironment: 'Dramatic cliffside silhouette looking upward into luminous night clouds',
    subjectAction: 'Soft night wind parting silver clouds above weathered stone',
    shotSize: 'wide_shot',
    cameraAngle: 'Contrapicado',
    selectedReferenceIds: [primaryRef.id],
  };
  const projWithRef: Project = {
    ...ambianceProj,
    references: [primaryRef],
    scenes: [sceneZero, sceneOne, sceneFour],
  };

  const zeroPrompt = runAdaptivePromptEngine(projWithRef, sceneZero).optimizedPrompt;
  assert.match(zeroPrompt, /exact visual anchor/i);
  assert.doesNotMatch(zeroPrompt, /no copy of reference image layout or exact composition/i);
  assert.doesNotMatch(zeroPrompt, /strictly as a color palette, lighting, and atmospheric mood guide/i);

  const onePrompt = runAdaptivePromptEngine(projWithRef, sceneOne).optimizedPrompt;
  assert.match(onePrompt, /intimate close-up detail framing and fresh angle/i);
  assert.match(onePrompt, /no copy of full wide reference layout/i);

  const fourPrompt = runAdaptivePromptEngine(projWithRef, sceneFour).optimizedPrompt;
  assert.match(fourPrompt, /strictly as a color palette, lighting, and atmospheric mood guide/i);
  assert.match(fourPrompt, /no copy of reference image layout or exact composition/i);
});

test('131. Universal 9-scene Ambiance Master Template (00-08), seamless loop animation, and absence-text leak sanitization across diverse themes', () => {
  // 1. Canonical 9-scene structure (00..08)
  assert.equal(AMBIANCE_DIRECTOR_TEMPLATE.length, 9);
  assert.deepEqual(
    AMBIANCE_DIRECTOR_TEMPLATE.map((s) => s.number),
    [0, 1, 2, 3, 4, 5, 6, 7, 8]
  );
  assert.equal(resolveAmbianceReferencePolicy(0), 'exact_clone');
  assert.equal(resolveAmbianceReferencePolicy(1), 'reference_detail');
  assert.equal(resolveAmbianceReferencePolicy(2), 'reference_expansion');
  assert.equal(resolveAmbianceReferencePolicy(3), 'reference_detail');
  assert.equal(resolveAmbianceReferencePolicy(4), 'dna_mood_only');
  assert.equal(resolveAmbianceReferencePolicy(5), 'dna_mood_only');
  assert.equal(resolveAmbianceReferencePolicy(6), 'dna_mood_only');
  assert.equal(resolveAmbianceReferencePolicy(7), 'dna_mood_only');
  assert.equal(resolveAmbianceReferencePolicy(8), 'dna_mood_only');

  const spec = buildAmbianceTemplatePromptSpec(8);
  assert.match(spec, /Escena 01/);
  assert.match(spec, /Escena 08/);
  assert.match(spec, /BASE: REFERENCIA/);
  assert.match(spec, /BASE: EXPANSIÓN DE REFERENCIA/);
  assert.match(spec, /BASE: ADN VISUAL/);

  // 2. Works cleanly on a Cyberpunk theme without hardcoded beach/jungle bias
  const cyberRef = {
    id: 'ref_cyber_alley',
    category: 'atmosphere' as const,
    role: 'aesthetic' as const,
    name: 'Atmósfera semilla 1 — Callejón Cyberpunk',
    description: 'Neon rain alley with lone hooded courier',
    priority: 3 as const,
    dataUrl: 'data:image/jpeg;base64,CYBER',
    fileName: 'cyber.jpg',
    mimeType: 'image/jpeg',
    uploadedAt: 1700000001,
  };
  const cyberScenes = createAmbianceMasterTemplateScenes({
    primaryReference: cyberRef,
    aspectRatio: '9:16',
    projectDescription: 'Rain-soaked neon cyberpunk metropolis at midnight',
  });
  assert.equal(cyberScenes.length, 9);
  // Act I (00-03) links primary reference; Act II-III (04-08) stay pure Visual DNA by default
  assert.deepEqual(cyberScenes[0].selectedReferenceIds, [cyberRef.id]);
  assert.deepEqual(cyberScenes[1].selectedReferenceIds, [cyberRef.id]);
  assert.deepEqual(cyberScenes[2].selectedReferenceIds, [cyberRef.id]);
  assert.deepEqual(cyberScenes[3].selectedReferenceIds, [cyberRef.id]);
  assert.deepEqual(cyberScenes[4].selectedReferenceIds, []);
  assert.deepEqual(cyberScenes[8].selectedReferenceIds, []);

  // 3. Scene 00 Animation Director emits locked-camera seamless ambiance loop phrasing
  const cyberProj: Project = {
    ...createBlankProject('Neon Rain Ambiance', '', '', 'blank_custom', 'ambiance'),
    references: [cyberRef],
    scenes: cyberScenes,
  };
  const loopAnim = buildContextualAnimationPrompt(cyberProj, cyberScenes[0]);
  assert.match(loopAnim.prompt, /seamless continuous ambiance loop/i);
  assert.match(loopAnim.prompt, /locked static/i);

  // 4. Legacy "None — uninhabited atmospheric ambiance shot" NEVER leaks into compiled prompts
  const dirtyScene: Scene = {
    ...cyberScenes[4],
    charactersInvolved: 'None — uninhabited atmospheric ambiance shot',
    subjectAction: 'Neon rain cascading over brutalist glass towers',
    locationAndEnvironment: 'High-altitude rainy cyberpunk skyline at night',
  };
  cyberProj.visualDna.characterDesign = 'None — uninhabited architectural and natural setting';
  const cleanPrompt = runAdaptivePromptEngine(cyberProj, dirtyScene).optimizedPrompt;
  assert.doesNotMatch(cleanPrompt, /None\s*[—–-]\s*uninhabited/i);
  assert.match(cleanPrompt, /Neon rain cascading/i);
});

test('132. Ambiance animation prompts enforce natural ambient audio only with strictly no music (concise & detailed, zero duplication) while Narrative stays untouched', () => {
  const ambianceProj = createBlankProject('Rainy Cabin Ambiance', '', '', 'blank_custom', 'ambiance');
  const scene0 = ambianceProj.scenes[0];
  const scene4 = ambianceProj.scenes[4];

  // 1. Concise mode (default) emits explicit ambient audio / no music line without repeating "no background music"
  const conciseZero = buildContextualAnimationPrompt(ambianceProj, scene0).prompt;
  assert.match(conciseZero, /Audio: natural diegetic ambient soundscape only matching the scene environment/i);
  assert.match(conciseZero, /strictly no background music, no musical score, no soundtrack, no narration, or voiceover/i);
  assert.equal((conciseZero.match(/no background music/gi) ?? []).length, 1);

  const conciseFour = buildContextualAnimationPrompt(ambianceProj, scene4).prompt;
  assert.match(conciseFour, /Audio: natural diegetic ambient soundscape only/i);
  assert.equal((conciseFour.match(/no background music/gi) ?? []).length, 1);

  // 2. Detailed mode emits AUDIO DIRECTION (AMBIANCE ONLY) section without repeating "no background music"
  const detailedScene: Scene = {
    ...scene4,
    animation: {
      ...scene4.animation,
      promptStyle: 'detailed',
      motionRestrictions: 'No sudden cuts, natural ambient sound only, no background music or soundtrack.',
    },
  };
  const detailedPrompt = buildContextualAnimationPrompt(ambianceProj, detailedScene).prompt;
  assert.match(detailedPrompt, /AUDIO DIRECTION \(AMBIANCE ONLY\):/);
  assert.match(detailedPrompt, /Natural diegetic ambient soundscape only matching the scene environment/i);
  assert.match(detailedPrompt, /strictly no background music, no musical score, no soundtrack/i);
  assert.equal((detailedPrompt.match(/no background music/gi) ?? []).length, 1);

  // 3. Narrative projects are completely untouched
  const narrativeProj = createBlankProject('Narrative Drama', '', '', 'blank_custom', 'narrative');
  const narrativeConcise = buildContextualAnimationPrompt(narrativeProj, narrativeProj.scenes[0]).prompt;
  assert.doesNotMatch(narrativeConcise, /Audio: natural diegetic ambient soundscape only/i);
  assert.doesNotMatch(narrativeConcise, /AUDIO DIRECTION \(AMBIANCE ONLY\)/i);

  const narrativeDetailed = buildContextualAnimationPrompt(narrativeProj, {
    ...narrativeProj.scenes[0],
    animation: { ...narrativeProj.scenes[0].animation, promptStyle: 'detailed' },
  }).prompt;
  assert.doesNotMatch(narrativeDetailed, /AUDIO DIRECTION \(AMBIANCE ONLY\)/i);
  assert.doesNotMatch(narrativeDetailed, /strictly no background music/i);
});

test('133. Moon project upgrade categorizes as Ambiance with Scene 00, lunar walking POV, underwater & sky scenes without polluting universal Ambiance template', () => {
  const moonRef = {
    id: 'ref_moon_ocean_01',
    category: 'atmosphere' as const,
    role: 'aesthetic' as const,
    name: 'Moon over boundless ocean',
    description: 'Colossal glowing silver moon resting on dark ocean horizon',
    priority: 3 as const,
    dataUrl: 'data:image/jpeg;base64,MOONREF',
    fileName: 'moon_ocean.jpg',
    mimeType: 'image/jpeg',
    uploadedAt: 1700000100,
  };

  // Existing Moon project previously categorized as narrative
  const legacyMoon: Project = {
    ...createBlankProject('Moon', 'Moonlit ocean ambiance', 'Giant moon over calm sea', 'blank_custom', 'narrative'),
    references: [moonRef],
  };

  assert.equal(isMoonProjectCandidate(legacyMoon), true);
  assert.equal(isMoonProjectCandidate(createStarterDemoProject()), false);
  assert.equal(
    isMoonProjectCandidate(createBlankProject('Tropical Beach Bar', '', '', 'blank_custom', 'ambiance')),
    false
  );

  const upgraded = applyMoonAmbianceTemplate(legacyMoon);
  assert.equal(upgraded.productionType, 'ambiance');
  assert.equal(upgraded.scenes.length, 9);
  assert.deepEqual(
    upgraded.scenes.map((s) => s.number),
    [0, 1, 2, 3, 4, 5, 6, 7, 8]
  );

  // Scene 00 linked to original Moon reference with locked static loop
  assert.deepEqual(upgraded.scenes[0].selectedReferenceIds, [moonRef.id]);
  assert.equal(upgraded.scenes[0].versions[0]?.dataUrl, moonRef.dataUrl);
  assert.equal(upgraded.scenes[0].animation.cameraMovement, 'static');

  // Scene 02 specifically walking POV on the Moon's surface
  const scene2 = upgraded.scenes[2];
  assert.match(scene2.name, /luna/i);
  assert.match(scene2.narrativeDescription, /walking POV.*lunar|surface of the Moon/i);
  assert.equal(scene2.animation.cameraMovement, 'tracking');
  assert.deepEqual(scene2.selectedReferenceIds, [moonRef.id]);

  // Explores underwater (Scenes 04 & 06) and sky (Scenes 05 & 08) using pure Visual DNA
  assert.match(upgraded.scenes[4].narrativeDescription, /underwater|beneath the tranquil midnight ocean/i);
  assert.equal(upgraded.scenes[4].cameraAngle, 'Contrapicado');
  assert.deepEqual(upgraded.scenes[4].selectedReferenceIds, []);

  assert.match(upgraded.scenes[5].narrativeDescription, /high in the night sky|cloud/i);
  assert.deepEqual(upgraded.scenes[5].selectedReferenceIds, []);

  assert.match(upgraded.scenes[6].narrativeDescription, /underwater|seabed/i);
  assert.deepEqual(upgraded.scenes[6].selectedReferenceIds, []);

  assert.match(upgraded.scenes[7].narrativeDescription, /lunar/i);
  assert.equal(upgraded.scenes[7].animation.cameraMovement, 'static');

  assert.match(upgraded.scenes[8].narrativeDescription, /night sky.*ocean|closing panorama/i);
  assert.equal(upgraded.scenes[8].shotSize, 'extreme_wide');

  // Animation prompts enforce ambient audio only / no music
  const anim2 = buildContextualAnimationPrompt(upgraded, scene2).prompt;
  assert.match(anim2, /Audio: natural diegetic ambient soundscape only/i);
  assert.match(anim2, /strictly no background music/i);

  // CRITICAL: Universal AMBIANCE_DIRECTOR_TEMPLATE stays 100% theme-agnostic (NO Moon/underwater hardcoded!)
  for (const slot of AMBIANCE_DIRECTOR_TEMPLATE) {
    assert.doesNotMatch(slot.directorBriefEs, /\bluna\b|\blunar\b|\bsubmarino\b/i);
    assert.doesNotMatch(slot.directorSpecEn, /\bmoon\b|\blunar\b|\bunderwater\b/i);
  }
});

test('134. Vehículos Hi-Tech × Sony (tech_vehicle) mode: 8-scene 9:16 blueprint, hyper-real dual-reference fusion image prompts, and completely silent video animation prompts', () => {
  assert.equal(TECH_VEHICLE_DIRECTOR_TEMPLATE.length, 8);
  const spec = buildTechVehicleTemplatePromptSpec(8);
  assert.match(spec, /HI-TECH × SONY/i);
  assert.match(spec, /SPEED-RAMP|ÓRBITA|100% INMÓVIL/i);
  assert.match(spec, /Escena 01/);
  assert.match(spec, /Escena 05/);
  assert.match(spec, /Escena 08/);
  assert.match(spec, /HÉROE SONY INTEGRADO/i);

  const vehicleRef = {
    id: 'ref_moto_01',
    category: 'master' as const,
    role: 'architecture' as const,
    name: 'Vehículo base — Moto Cafe Racer #7',
    description: 'Referencia del vehículo (auto o moto): base de silueta y chasis',
    priority: 5 as const,
    dataUrl: 'data:image/jpeg;base64,MOTO',
    fileName: 'moto.jpg',
    mimeType: 'image/jpeg',
    uploadedAt: 1700000200,
  };
  const sonyRef = {
    id: 'ref_sony_02',
    category: 'tech_props' as const,
    role: 'aesthetic' as const,
    name: 'Producto Sony — WH-1000XM4',
    description: 'Referencia de producto Sony: acabados mate, rejillas acústicas y logo SONY',
    priority: 5 as const,
    dataUrl: 'data:image/jpeg;base64,SONY',
    fileName: 'sony_xm4.jpg',
    mimeType: 'image/jpeg',
    uploadedAt: 1700000201,
  };

  const baseTechProj = createBlankProject(
    'Moto Sony XM4 Prototype',
    'Moto hi-tech fusionada con Sony WH-1000XM4',
    '',
    'blank_custom',
    'tech_vehicle'
  );
  assert.equal(baseTechProj.productionType, 'tech_vehicle');
  assert.equal(baseTechProj.scenes.length, 8);
  assert.equal(baseTechProj.scenes.every((s) => s.aspectRatio === '9:16'), true);
  assert.match(baseTechProj.visualDna.artisticStyle, /hyper-realistic/i);

  const pairedScenes = createTechVehicleMasterTemplateScenes({
    referenceIds: [vehicleRef.id, sonyRef.id],
    aspectRatio: '9:16',
  });
  const techProj: Project = {
    ...baseTechProj,
    references: [vehicleRef, sonyRef],
    scenes: pairedScenes,
  };

  // Image prompt radically redesigns donor Vehicle (Reference 01) + Sony Product (Reference 02) into Neo-Tokyo/Syd Mead prototype and sanitizes stale sportbike wording
  const staleSportbikeScene = {
    ...pairedScenes[0],
    subjectAction: 'The custom sportbike stands stationary reflecting daylight along its Sony matte bodywork.',
    lighting: 'Natural zenithal skylight with crisp shadow falloff underneath the belly pan.',
    negativeInstructions: 'No CGI appearance, no floating studio cutouts, no watermarks.',
  };
  const techProjWithDnaDupes: Project = {
    ...techProj,
    visualDna: {
      ...techProj.visualDna,
      visualRestrictions: 'No CGI appearance, no floating studio cutouts, no watermarks.',
    },
  };
  const techEngineResult = runAdaptivePromptEngine(techProjWithDnaDupes, staleSportbikeScene);
  const imgPrompt = techEngineResult.optimizedPrompt;
  assert.match(imgPrompt, /Ultra-hi-tech fully enclosed concept motorcycle redesign/i);
  assert.match(imgPrompt, /COMPLETELY ENCASE AND REBUILD the entire vehicle from nose to tail into a 100% fully enclosed/i);
  assert.match(imgPrompt, /Completely seal every mechanical cavity, engine block, tubular frame rail, swingarm gap, and under-seat void/i);
  assert.match(imgPrompt, /full enclosed oversized matte-polymer aerodynamic wheel shrouds encasing BOTH the front and rear wheels/i);
  assert.match(imgPrompt, /Reference 01/i);
  assert.match(imgPrompt, /Reference 02/i);
  assert.match(imgPrompt, /SONY/i);
  assert.doesNotMatch(imgPrompt, /The custom sportbike/i);
  assert.doesNotMatch(imgPrompt, /belly pan/i);
  assert.match(imgPrompt, /no stock factory street motorcycle or showroom superbike/i);
  assert.match(imgPrompt, /no exposed engine block or open tubular frame gaps/i);
  assert.match(imgPrompt, /no open gap under the seat/i);
  assert.match(imgPrompt, /no exposed conventional exhaust pipe/i);
  assert.match(imgPrompt, /no transparent windshield/i);
  assert.match(imgPrompt, /no CGI look/i);
  assert.doesNotMatch(imgPrompt, /no CGI appearance/i);
  assert.doesNotMatch(imgPrompt, /no floating studio cutouts/i);
  assert.deepEqual(
    techEngineResult.diagnostics.validationFindings.filter((f) => f.severity === 'error'),
    []
  );

  // Animation prompts (concise & detailed) strictly enforce SILENT VIDEO (NO AUDIO) with zero duplication and zero 'engine' priming
  const animConcise = buildContextualAnimationPrompt(techProj, pairedScenes[0]).prompt;
  assert.match(animConcise, /Audio: completely silent video with zero audio track/i);
  assert.match(animConcise, /strictly no ambient sound, no background music, no sound effects/i);
  assert.doesNotMatch(animConcise, /\bengine\b/i);
  assert.equal((animConcise.match(/completely silent video/gi) ?? []).length, 1);

  const animDetailed = buildContextualAnimationPrompt(techProj, {
    ...pairedScenes[4],
    animation: { ...pairedScenes[4].animation, promptStyle: 'detailed' },
  }).prompt;
  assert.match(animDetailed, /AUDIO DIRECTION \(SILENT — NO AUDIO\):/);
  assert.match(animDetailed, /Completely silent video with zero audio track/i);
  assert.equal((animDetailed.match(/completely silent video/gi) ?? []).length, 1);
});

test('135. 1-click Tech Vehicle Hero 9:16 lock swaps raw vehicle for approved Scene 01 Hero across Scenes 02-08, retains Sony product ref, stays idempotent, and compiles Hero continuity prompts', () => {
  const vehicleRef = {
    id: 'ref_raw_moto',
    category: 'master' as const,
    role: 'architecture' as const,
    name: 'Vehículo base — Moto Cafe Racer #7',
    description: 'Referencia del vehículo (auto o moto): base de silueta y chasis',
    priority: 5 as const,
    dataUrl: 'data:image/jpeg;base64,RAWMOTO',
    fileName: 'raw_moto.jpg',
    mimeType: 'image/jpeg',
    uploadedAt: 1700000300,
  };
  const sonyRef = {
    id: 'ref_sony_xm4',
    category: 'tech_props' as const,
    role: 'aesthetic' as const,
    name: 'Producto Sony — WH-1000XM4',
    description: 'Referencia de producto Sony: acabados mate, rejillas acústicas y logo SONY',
    priority: 5 as const,
    dataUrl: 'data:image/jpeg;base64,SONYXM4',
    fileName: 'sony_xm4.jpg',
    mimeType: 'image/jpeg',
    uploadedAt: 1700000301,
  };

  const baseProj = createBlankProject(
    'Moto Sony XM4 Hero Lock Test',
    'Moto hi-tech fusionada con Sony WH-1000XM4',
    '',
    'tech_vehicle_sony_hyperreal',
    'tech_vehicle'
  );
  const heroVersion = {
    id: 'ver_hero_01',
    label: 'v1',
    dataUrl: 'data:image/jpeg;base64,FUSEDMOTOHERO916',
    fileName: 'hero_moto_sony_9x16.jpg',
    uploadedAt: 1700000400,
    notes: 'Hero 9:16 fusionado aprobado',
  };
  const scenes = createTechVehicleMasterTemplateScenes({
    referenceIds: [vehicleRef.id, sonyRef.id],
    aspectRatio: '9:16',
  }).map((s) =>
    s.number === 1
      ? { ...s, versions: [heroVersion], activeVersionId: heroVersion.id }
      : s
  );

  const initialProj: Project = {
    ...baseProj,
    references: [vehicleRef, sonyRef],
    scenes,
  };

  const { updatedProject, heroRef, updatedSceneCount } =
    applyTechVehicleHeroToFollowupScenes(
      initialProj,
      initialProj.scenes[0],
      heroVersion,
      1700000500
    );

  assert.equal(updatedSceneCount, 7);
  assert.equal(isTechVehicleHeroReference(heroRef), true);
  assert.equal(heroRef.category, 'approved_scenes');
  assert.equal(updatedProject.scenes[0].status, 'approved');
  assert.equal(updatedProject.scenes[0].versions[0].promotedToReferenceId, heroRef.id);
  // Scene 01 keeps original raw moto + Sony refs untouched
  assert.deepEqual(updatedProject.scenes[0].selectedReferenceIds, [vehicleRef.id, sonyRef.id]);

  // Scenes 02-08 replace raw moto with approved Hero 9:16 as Ref 01 while keeping Sony product as Ref 02
  const followups = updatedProject.scenes.filter((s) => s.number >= 2);
  assert.equal(followups.length, 7);
  for (const s of followups) {
    assert.deepEqual(s.selectedReferenceIds, [heroRef.id, sonyRef.id]);
    assert.equal(s.continuity.comparedReferenceId, heroRef.id);
    assert.equal(s.referenceControls?.[heroRef.id]?.role, 'visual_continuity');
  }

  // Re-clicking stays idempotent (no duplicate Hero references created)
  const secondPass = applyTechVehicleHeroToFollowupScenes(
    updatedProject,
    updatedProject.scenes[0],
    updatedProject.scenes[0].versions[0],
    1700000600
  );
  assert.equal(secondPass.heroRef.id, heroRef.id);
  assert.equal(secondPass.updatedProject.references.length, updatedProject.references.length);

  // Follow-up prompt uses approved 9:16 Hero continuity lead rather than repeating wide hero framing
  const scene5Prompt = runAdaptivePromptEngine(
    updatedProject,
    updatedProject.scenes[4]
  ).optimizedPrompt;
  assert.match(scene5Prompt, /Hyper-realistic automotive editorial continuity/i);
  assert.match(scene5Prompt, /approved 9:16 Hero fused 100% enclosed hi-tech Sony concept motorcycle anchor/i);
  assert.match(scene5Prompt, /bold dramatic editorial angle and framing rather than repeating the wide hero shot/i);
  assert.match(scene5Prompt, /Reference 01/i);
  assert.match(scene5Prompt, /Reference 02/i);
});

test('136. Strict Moto vs Auto vehicleSubtype isolation (zero cross-bleed) and 3 isolated Studio Apps project filtering preserve every project', () => {
  const carRef = {
    id: 'ref_car_01',
    category: 'master' as const,
    role: 'architecture' as const,
    name: 'Vehículo base — Porsche 911 GT3',
    description: 'Referencia del auto base para fusión hi-tech Sony',
    priority: 5 as const,
    dataUrl: 'data:image/jpeg;base64,CAR',
    fileName: 'car.jpg',
    mimeType: 'image/jpeg',
    uploadedAt: 1700000700,
  };
  const sonyRef = {
    id: 'ref_sony_cd',
    category: 'tech_props' as const,
    role: 'aesthetic' as const,
    name: 'Producto Sony — Discman D-50',
    description: 'Referencia de producto Sony con acabados mate y controles táctiles',
    priority: 5 as const,
    dataUrl: 'data:image/jpeg;base64,SONYCD',
    fileName: 'sony_cd.jpg',
    mimeType: 'image/jpeg',
    uploadedAt: 1700000701,
  };

  const carBase = createBlankProject(
    'Auto Sony Discman Prototype',
    'Auto hi-tech 100% cerrado fusionado con Sony Discman',
    '',
    'tech_vehicle_sony_hyperreal',
    'tech_vehicle',
    'car'
  );
  assert.equal(carBase.vehicleSubtype, 'car');
  const carScenes = createTechVehicleMasterTemplateScenes({
    referenceIds: [carRef.id, sonyRef.id],
    aspectRatio: '9:16',
    vehicleSubtype: 'car',
  });
  const carProj: Project = {
    ...carBase,
    references: [carRef, sonyRef],
    scenes: carScenes,
  };

  const carPrompt = runAdaptivePromptEngine(carProj, carScenes[0]).optimizedPrompt;
  assert.match(carPrompt, /Ultra-hi-tech fully enclosed concept car redesign/i);
  assert.match(carPrompt, /seamless flush darkened glass canopy/i);
  assert.match(carPrompt, /oversized solid flat matte-polymer aerodynamic wheel covers\/shrouds/i);
  assert.match(carPrompt, /no generic modern showroom supercar/i);
  assert.match(carPrompt, /no exterior side mirrors or protruding door handles/i);
  // Zero motorcycle prompt bleed into Car project
  assert.doesNotMatch(carPrompt, /\bmotorcycle\b/i);
  assert.doesNotMatch(carPrompt, /\bMotoGP\b/i);
  assert.doesNotMatch(carPrompt, /\bsuperbike\b/i);
  assert.doesNotMatch(carPrompt, /\btransparent windshield\b/i);
  assert.doesNotMatch(carPrompt, /\bswingarm\b/i);

  // Explicit motorcycle subtype stays 100% enclosed and free of car wording
  const motoBase = createBlankProject(
    'Moto Sony XM4 Sealed',
    'Moto hi-tech toda cerrada',
    '',
    'tech_vehicle_sony_hyperreal',
    'tech_vehicle',
    'motorcycle'
  );
  assert.equal(motoBase.vehicleSubtype, 'motorcycle');
  const motoProj: Project = {
    ...motoBase,
    references: [
      { ...carRef, id: 'ref_moto_x', name: 'Vehículo base — Donor 01', description: 'Donor chassis' },
      sonyRef,
    ],
    scenes: createTechVehicleMasterTemplateScenes({
      referenceIds: ['ref_moto_x', sonyRef.id],
      aspectRatio: '9:16',
      vehicleSubtype: 'motorcycle',
    }),
  };
  const motoPrompt = runAdaptivePromptEngine(motoProj, motoProj.scenes[0]).optimizedPrompt;
  assert.match(motoPrompt, /Ultra-hi-tech fully enclosed concept motorcycle redesign/i);
  assert.doesNotMatch(motoPrompt, /darkened glass canopy/i);
  assert.doesNotMatch(motoPrompt, /protruding door handles/i);

  // 3 isolated Studio Apps separate projects cleanly without losing any existing project
  assert.equal(STUDIO_APPS.length, 3);
  const narrativeProj = createBlankProject('Corto Narrativo', '', '', 'blank_custom', 'narrative');
  const legacyUntypedProj: Project = { ...createStarterDemoProject(), productionType: undefined };
  const ambianceProj = createBlankProject('Moon Ambiance', '', '', 'blank_custom', 'ambiance');
  const allProjects = [narrativeProj, legacyUntypedProj, ambianceProj, carProj, motoProj];

  assert.equal(getProjectAppId(legacyUntypedProj), 'narrative');
  const narrativeOnly = filterProjectsByApp(allProjects, 'narrative');
  const ambianceOnly = filterProjectsByApp(allProjects, 'ambiance');
  const techOnly = filterProjectsByApp(allProjects, 'tech_vehicle');

  assert.equal(narrativeOnly.length, 2);
  assert.equal(ambianceOnly.length, 1);
  assert.equal(techOnly.length, 2);
  assert.equal(
    narrativeOnly.length + ambianceOnly.length + techOnly.length,
    allProjects.length
  );
});

test('137. Exact 8-scene Moto & Auto leftward templates + automatic Storyboard cross-scene continuity chaining (Esc 04 <-> 05 <-> 06, 02 -> 07, 03 -> 08)', () => {
  const motoTemplate = getTechVehicleTemplate('motorcycle');
  const carTemplate = getTechVehicleTemplate('car');
  assert.equal(motoTemplate.length, 8);
  assert.equal(carTemplate.length, 8);

  const expectedIds = [
    'hero_general_wide',
    'front_detail',
    'rear_detail',
    'interior_console_steering',
    'console_detail',
    'steering_handlebar_detail',
    'low_angle_front_wheel',
    'overhead_rear_view',
  ];
  assert.deepEqual(
    motoTemplate.map((s) => s.id),
    expectedIds
  );
  assert.deepEqual(
    carTemplate.map((s) => s.id),
    expectedIds
  );
  // Clean camera-only orbit/arc choreography across all 8 scenes (Orbit on Scenes 01, 07, 08; brisk forward curved push-in on Scene 03 rear detail)
  const expectedCameraMoves = ['orbit', 'dolly_in', 'dolly_in', 'dolly_in', 'tracking', 'dolly_in', 'orbit', 'orbit'];
  assert.deepEqual(
    motoTemplate.map((s) => s.recommendedCameraMovement),
    expectedCameraMoves
  );
  assert.deepEqual(
    carTemplate.map((s) => s.recommendedCameraMovement),
    expectedCameraMoves
  );
  // Car template has zero motorcycle terms; Moto template has zero car steering wheel terms
  assert.doesNotMatch(
    carTemplate.map((s) => `${s.titleEs} ${s.directorSpecEn}`).join(' '),
    /\b(motorcycle|manubrio|handlebar|clip-on|fairing)\b/i
  );
  assert.doesNotMatch(
    motoTemplate.map((s) => `${s.titleEs} ${s.directorSpecEn}`).join(' '),
    /\b(yoke\s+steering|paddle\s+shifters|darkened\s+glass\s+canopy)\b/i
  );

  // Storyboard cross-scene continuity chaining: upload Hero (Esc 01) + Console (Esc 05) + Front (Esc 02) + Rear (Esc 03)
  const rawMotoRef = {
    id: 'ref_raw_donor',
    category: 'master' as const,
    role: 'architecture' as const,
    name: 'Vehículo base — Moto',
    description: 'Donor motorcycle',
    priority: 5 as const,
    dataUrl: 'data:image/jpeg;base64,RAW',
    fileName: 'raw.jpg',
    mimeType: 'image/jpeg',
    uploadedAt: 1700001000,
  };
  const sonyRef = {
    id: 'ref_sony_hw',
    category: 'tech_props' as const,
    role: 'aesthetic' as const,
    name: 'Producto Sony — XM4',
    description: 'Sony hardware design language',
    priority: 5 as const,
    dataUrl: 'data:image/jpeg;base64,SONY',
    fileName: 'sony.jpg',
    mimeType: 'image/jpeg',
    uploadedAt: 1700001001,
  };

  const baseProj = createBlankProject(
    'Moto Continuity Test',
    'Moto hi-tech toda cerrada',
    '',
    'tech_vehicle_sony_hyperreal',
    'tech_vehicle',
    'motorcycle'
  );
  const scenesWithStoryboardImages = createTechVehicleMasterTemplateScenes({
    referenceIds: [rawMotoRef.id, sonyRef.id],
    aspectRatio: '9:16',
    vehicleSubtype: 'motorcycle',
  }).map((s) => {
    if (s.number === 1 || s.number === 2 || s.number === 3 || s.number === 5) {
      const verId = `ver_sb_${s.number}`;
      return {
        ...s,
        versions: [
          {
            id: verId,
            label: 'v1',
            dataUrl: `data:image/jpeg;base64,SCENE_${s.number}`,
            fileName: `scene_${s.number}.jpg`,
            uploadedAt: 1700001100 + s.number,
            notes: `Storyboard Esc ${s.number}`,
          },
        ],
        activeVersionId: verId,
      };
    }
    return s;
  });

  const projBeforeSync: Project = {
    ...baseProj,
    references: [rawMotoRef, sonyRef],
    scenes: scenesWithStoryboardImages,
  };

  const syncRes = syncTechVehicleStoryboardContinuity(projBeforeSync, 1700001200);
  assert.deepEqual(syncRes.anchoredSceneNumbers, [1, 2, 3, 5]);
  assert.equal(syncRes.linkedSceneCount, 7);

  const synced = syncRes.updatedProject;
  const esc01RefId = synced.scenes[0].versions[0].promotedToReferenceId!;
  const esc02RefId = synced.scenes[1].versions[0].promotedToReferenceId!;
  const esc03RefId = synced.scenes[2].versions[0].promotedToReferenceId!;
  const esc05RefId = synced.scenes[4].versions[0].promotedToReferenceId!;

  // Esc 04 (Interior consola + manubrio) automatically puts Esc 05 Console as Ref #01 + Esc 01 Hero as Ref #02 + Sony as Ref #03!
  assert.deepEqual(synced.scenes[3].selectedReferenceIds, [esc05RefId, esc01RefId, sonyRef.id]);
  // Esc 06 (Macro amortiguador trasero) automatically receives Esc 01 Hero + Esc 03 Rear + Sony!
  assert.deepEqual(synced.scenes[5].selectedReferenceIds, [esc01RefId, esc03RefId, sonyRef.id]);
  // Esc 07 (Contrapicado llanta delantera) receives Esc 01 Hero + Esc 02 Front + Sony!
  assert.deepEqual(synced.scenes[6].selectedReferenceIds, [esc01RefId, esc02RefId, sonyRef.id]);
  // Esc 08 (Arriba mirando atrás) receives Esc 01 Hero + Esc 03 Rear + Sony!
  assert.deepEqual(synced.scenes[7].selectedReferenceIds, [esc01RefId, esc03RefId, sonyRef.id]);

  // Prompt compiled for Esc 04 MUST lock the exact Sony console from Storyboard + Hero bodywork and forbid a blank empty tank!
  const esc04Prompt = runAdaptivePromptEngine(synced, synced.scenes[3]).optimizedPrompt;
  assert.match(esc04Prompt, /Hyper-realistic Storyboard cockpit continuity/i);
  assert.match(esc04Prompt, /lock 100% of the exact physical Sony control console from Reference 02/i);
  assert.match(esc04Prompt, /Reference 01 as the approved 9:16 Hero exterior bodywork/i);
  assert.match(esc04Prompt, /NEVER omit or simplify this Sony console into a blank surface/i);
  assert.match(esc04Prompt, /no blank empty fuel tank without the recessed Sony console/i);

  // Animation prompt on Scene 04 uses continuous uninterrupted curved glide and is completely silent
  const esc04Anim = buildContextualAnimationPrompt(synced, synced.scenes[3]).prompt;
  assert.match(esc04Anim, /^In one continuous, uninterrupted shot, the camera glides smoothly forward along a gentle curve/i);
  assert.match(esc04Anim, /easing gently to a steady stop/i);
  assert.match(esc04Anim, /The custom concept motorcycle and all visible parts stay completely still, solid, and unchanged in place inside the white hangar; only the camera moves/i);
  assert.match(esc04Anim, /Audio: completely silent video with zero audio track/i);

  // Applying Car 8-scene master template preserves uploaded Storyboard images while switching anatomy cleanly to Car AND upgrading hangar decor to the bright white R&D epoxy workshop
  const legacyConcreteSynced: Project = {
    ...synced,
    visualDna: {
      ...synced.visualDna,
      architecturalLanguage: 'Old dark raw concrete hangar',
      environmentalDesign: 'Old raw concrete floor',
    },
  };
  const upgradedCar = applyTechVehicleMasterTemplateToProject(legacyConcreteSynced, 'car', 1700001300);
  assert.equal(upgradedCar.vehicleSubtype, 'car');
  assert.equal(upgradedCar.scenes.length, 8);
  assert.equal(upgradedCar.scenes[4].versions.length, 1);
  assert.equal(upgradedCar.scenes[4].versions[0].dataUrl, 'data:image/jpeg;base64,SCENE_5');
  assert.equal(upgradedCar.scenes[0].animation.cameraMovement, 'orbit');
  assert.equal(upgradedCar.scenes[7].animation.cameraMovement, 'orbit');
  assert.match(upgradedCar.scenes[5].name, /volante/i);
  assert.match(upgradedCar.visualDna.architecturalLanguage, /bright white industrial R&D workshop hangar completely empty of any other vehicles/i);
  assert.match(upgradedCar.visualDna.environmentalDesign, /semi-gloss light-gray sealed industrial epoxy/i);
  assert.match(upgradedCar.visualDna.environmentalDesign, /faded yellow floor safety line/i);
  assert.match(upgradedCar.visualDna.lightingDirectionIntensity, /overhead linear industrial LED/i);
  assert.match(upgradedCar.scenes[0].locationAndEnvironment, /completely empty of any other vehicles/i);
  assert.doesNotMatch(upgradedCar.scenes[0].locationAndEnvironment, /support trucks/i);

  const upgradedCarHeroPrompt = runAdaptivePromptEngine(upgradedCar, upgradedCar.scenes[0]).optimizedPrompt;
  assert.match(upgradedCarHeroPrompt, /bright white industrial R&D workshop hangar/i);
  assert.match(upgradedCarHeroPrompt, /light-gray.*epoxy floor/i);
  assert.match(upgradedCarHeroPrompt, /overhead linear.*LED/i);
  assert.match(upgradedCarHeroPrompt, /no other vehicles, trucks, vans, or parked machines in the background/i);
  assert.doesNotMatch(upgradedCarHeroPrompt, /support trucks/i);
  assert.doesNotMatch(upgradedCarHeroPrompt, /\bmotorcycle\b/i);

  // Resetting from scratch wipes ALL references, cover image, and Storyboard versions while keeping 8 clean empty-hangar scenes
  const wipedMoto = resetTechVehicleProjectFromScratch(synced, 'motorcycle', 1700001400);
  assert.equal(wipedMoto.vehicleSubtype, 'motorcycle');
  assert.equal(wipedMoto.references.length, 0);
  assert.equal(wipedMoto.coverImageUrl, '');
  assert.equal(wipedMoto.scenes.length, 8);
  assert.equal(wipedMoto.scenes.every((s) => s.versions.length === 0 && s.selectedReferenceIds.length === 0), true);
  assert.match(wipedMoto.scenes[0].locationAndEnvironment, /completely empty of any other vehicles/i);
});

test('138. Hi-Tech Studio supports all 6 vehicle categories, instant Vehicle/Product reference swap across all 8 scenes, and 0-reference Free Futuristic Invention producing distinct terrestrial & flying craft', () => {
  // 1. All 5 concrete archetypes produce valid 8-scene energetic speed-ramped silent templates (with Scene 01 & 08 orbit) in an empty bright white R&D hangar
  for (const subtype of ['motorcycle', 'car', 'rover', 'hyper_pod', 'flying_craft'] as const) {
    const tpl = getExtendedTechVehicleTemplate(subtype);
    assert.equal(tpl.length, 8);
    assert.equal(tpl[0].recommendedCameraMovement, 'orbit');
    assert.equal(tpl[6].recommendedCameraMovement, 'orbit');
    assert.equal(tpl[7].recommendedCameraMovement, 'orbit');
    assert.equal(
      tpl.every(
        (s) =>
          s.recommendedCameraMovement !== 'static' &&
          /^In one continuous, uninterrupted shot, the camera (glides|moves)/i.test(s.cameraNotesEn) &&
          /easing gently to a steady stop/i.test(s.cameraNotesEn) &&
          !/\b(robotic-arm|robotic arm|camera arm|gimbal|crane|jib|slider|tripod|brisk|accelerates|speed-ramp)\b/i.test(s.cameraNotesEn)
      ),
      true
    );
    assert.match(tpl[0].directorSpecEn, /bright white.*hangar|R&D workshop hangar/i);
  }
  assert.match(getExtendedTechVehicleTemplate('flying_craft')[0].directorBriefEs, /VTOL|volador|turbinas/i);
  assert.match(getExtendedTechVehicleTemplate('rover')[6].directorBriefEs, /llanta|suspensión/i);
  assert.match(getExtendedTechVehicleTemplate('hyper_pod')[6].directorBriefEs, /sin eje|hubless|rueda/i);

  // 2. Mode 1 (Reference Fusion): uploading & swapping Vehicle / Product photos immediately updates ALL 8 scenes
  let proj = createBlankProject(
    'Estudio Hi-Tech Test',
    'Prototipo experimental',
    '',
    'tech_vehicle_sony_hyperreal',
    'tech_vehicle',
    'motorcycle'
  );
  proj = replaceTechVehicleSlotReference(
    proj,
    'vehicle',
    { dataUrl: 'data:image/jpeg;base64,VEH_1', fileName: 'moto_1.jpg' },
    { now: 1700002001 }
  );
  proj = replaceTechVehicleSlotReference(
    proj,
    'product',
    { dataUrl: 'data:image/jpeg;base64,PROD_1', fileName: 'sony_walkman.jpg' },
    { now: 1700002002 }
  );
  const slots1 = getTechVehicleSlotReferences(proj);
  assert.equal(slots1.vehicleRef?.fileName, 'moto_1.jpg');
  assert.equal(slots1.productRef?.fileName, 'sony_walkman.jpg');
  assert.equal(
    proj.scenes.every(
      (s) =>
        s.selectedReferenceIds.includes(slots1.vehicleRef!.id) &&
        s.selectedReferenceIds.includes(slots1.productRef!.id)
    ),
    true
  );

  // Simulate Hero image uploaded to Scene 01, then SWAP Vehicle to a brand-new car photo -> old Hero & old vehicle MUST clear across all 8 scenes!
  const withHero = applyTechVehicleHeroToFollowupScenes(
    proj,
    proj.scenes[0],
    {
      id: 'ver_hero_old',
      label: 'v1',
      dataUrl: 'data:image/jpeg;base64,OLD_HERO',
      fileName: 'old_hero.jpg',
      uploadedAt: 1700002003,
      notes: 'old hero',
    },
    1700002004
  ).updatedProject;
  assert.ok(getTechVehicleSlotReferences(withHero).heroRef);

  const swappedVeh = replaceTechVehicleSlotReference(
    withHero,
    'vehicle',
    { dataUrl: 'data:image/jpeg;base64,VEH_2', fileName: 'auto_nuevo.jpg' },
    { now: 1700002005 }
  );
  const slots2 = getTechVehicleSlotReferences(swappedVeh);
  assert.equal(slots2.vehicleRef?.fileName, 'auto_nuevo.jpg');
  assert.equal(slots2.productRef?.fileName, 'sony_walkman.jpg');
  assert.equal(slots2.heroRef, null);
  assert.equal(
    swappedVeh.scenes.every(
      (s) =>
        s.selectedReferenceIds.includes(slots2.vehicleRef!.id) &&
        s.selectedReferenceIds.includes(slots2.productRef!.id) &&
        !s.selectedReferenceIds.includes(slots1.vehicleRef!.id)
    ),
    true
  );

  // Swapping Product photo updates all 8 scenes cleanly
  const swappedProd = replaceTechVehicleSlotReference(
    swappedVeh,
    'product',
    { dataUrl: 'data:image/jpeg;base64,PROD_2', fileName: 'sony_cd.jpg' },
    { now: 1700002006 }
  );
  const slots3 = getTechVehicleSlotReferences(swappedProd);
  assert.equal(slots3.productRef?.fileName, 'sony_cd.jpg');
  assert.equal(
    swappedProd.scenes.every((s) => s.selectedReferenceIds.includes(slots3.productRef!.id)),
    true
  );

  // 3. Mode 2 (Free Futuristic Invention): works cleanly with 0 references, rolls distinct futuristic vehicles (terrestrial & flying), and compiles rich bolted-panel + exposed-cable prompts consistently across all 8 scenes
  const rollA = rollRandomTechVehicleConcept('random', null, 1700003001);
  const rollB = rollRandomTechVehicleConcept('random', rollA.id, 1700003002);
  assert.notEqual(rollA.id, rollB.id);
  assert.notEqual(rollA.resolvedSubtype, rollB.resolvedSubtype);

  const flyingProj = applyTechVehicleStudioConfig(
    resetTechVehicleProjectFromScratch(swappedProd, 'flying_craft', 1700003010),
    {
      mode: 'free_concept',
      subtype: 'flying_craft',
      rerollConcept: true,
      now: 1700003011,
    }
  );
  assert.equal(flyingProj.techVehicleMode, 'free_concept');
  assert.equal(flyingProj.vehicleSubtype, 'flying_craft');
  assert.equal(flyingProj.techVehicleConcept?.resolvedSubtype, 'flying_craft');
  assert.equal(flyingProj.references.length, 0);
  assert.equal(flyingProj.scenes.length, 8);

  const flyingPrompt01 = runAdaptivePromptEngine(flyingProj, flyingProj.scenes[0]).optimizedPrompt;
  const flyingPrompt05 = runAdaptivePromptEngine(flyingProj, flyingProj.scenes[4]).optimizedPrompt;
  assert.match(flyingPrompt01, new RegExp(flyingProj.techVehicleConcept!.codename));
  assert.match(flyingPrompt05, new RegExp(flyingProj.techVehicleConcept!.codename));
  assert.match(flyingPrompt01, /industrial VTOL flying craft/i);
  assert.match(flyingPrompt01, /bright white industrial R&D workshop hangar/i);
  assert.match(flyingPrompt01, /no road wheels or conventional rubber car tires/i);
  assert.match(flyingPrompt01, /no other vehicles, trucks, vans, or parked machines in the background/i);
});

test('139. Synced TechVehicleFusionProfile updates Visual DNA palette & materials to Product dominant colors (e.g. Sony MDR-3R Silver + Cobalt Blue) and locks exact Vehicle morphology (salt-flat dragster) with zero stale matte-obsidian/copper bleed', () => {
  let proj = createBlankProject(
    'MDR-3R Salt Flat Fusion',
    'Moto salt-flat con Sony MDR-3R plata y azul',
    '',
    'tech_vehicle_sony_hyperreal',
    'tech_vehicle',
    'motorcycle'
  );
  proj = replaceTechVehicleSlotReference(
    proj,
    'vehicle',
    { dataUrl: 'data:image/jpeg;base64,SALT_FLAT_BIKE', fileName: 'salt_flat_honda.jpg' },
    { now: 1700004001 }
  );
  proj = replaceTechVehicleSlotReference(
    proj,
    'product',
    { dataUrl: 'data:image/jpeg;base64,SONY_MDR3R', fileName: 'sony_mdr3r_silver_blue.webp' },
    { now: 1700004002 }
  );

  // Apply Vision-extracted fusion profile: Silver/Light-Gray + Cobalt-Blue Sony MDR-3R on Salt-Flat horizontal-tube dragster with exposed lower engine core
  const synced = applyTechVehicleFusionProfileToProject(
    proj,
    {
      analyzedAt: 1700004003,
      detectedSubtype: 'motorcycle',
      vehicleSummaryEs: 'Moto dragster de salar alargada de tubo horizontal con motor central expuesto y frente plano',
      vehicleMorphologyEn:
        'ultra-long stretched horizontal-tube salt-flat dragster motorcycle with blunt flat rectangular LED nose, bolted horizontal upper shell, exposed central boxer mechanical drive core, external coilover rear shock, and solid aero disc wheels',
      hasExposedMechanics: true,
      productNameEs: 'Audífonos retro Sony MDR-3R plata aluminio y espuma azul cobalto',
      productBrandMark: 'SONY MDR-3R',
      productDominantColorEn:
        'brushed light silver aluminum (#CFD5DC) and matte cool light-gray polymer (#A6AEB8) with vibrant cobalt-blue (#3B75A9) acoustic accents',
      productMaterialsEn:
        'brushed stamped silver aluminum structural rails, matte cool light-gray molded polymer joints, textured cobalt-blue acoustic foam inserts, and dark charcoal braided cables',
      productHardwareMotifsEn:
        'rectangular dot-matrix perforated speaker grille plates, stepped aluminum headband adjustment sliders, and circular cobalt-blue acoustic hub rings',
      paletteColors: [
        { name: 'Plata aluminio cepillado', hex: '#CFD5DC', usage: 'Carrocería principal (Producto)' },
        { name: 'Gris polímero claro', hex: '#A6AEB8', usage: 'Paneles secundarios' },
        { name: 'Azul cobalto acústico', hex: '#3B75A9', usage: 'Acentos y detalles' },
        { name: 'Carbón mecánico', hex: '#1F2328', usage: 'Chasis y neumáticos' },
        { name: 'Blanco taller R&D', hex: '#E6EAEF', usage: 'Hangar limpio' },
      ],
    },
    1700004003
  );

  // Visual DNA palette MUST be updated to Silver + Cobalt Blue (no stale Obsidian/Copper!)
  assert.equal(synced.visualDna.colorPalette[0].hex, '#CFD5DC');
  assert.equal(synced.visualDna.colorPalette[2].hex, '#3B75A9');
  assert.match(synced.visualDna.materialsAndTextures, /brushed light silver aluminum/i);
  assert.match(synced.visualDna.materialsAndTextures, /cobalt-blue/i);

  // Scene 01 prompt MUST enforce Product dominant Silver + Cobalt Blue colors, lock Salt-Flat horizontal-tube morphology, preserve exposed mechanics, and NEVER bleed matte-obsidian/copper/bullet-nose!
  const prompt01 = runAdaptivePromptEngine(synced, synced.scenes[0]).optimizedPrompt;
  assert.match(prompt01, /STRICT MORPHOLOGY-ONLY LOCK from Reference 01/i);
  assert.match(prompt01, /ultra-long stretched horizontal-tube salt-flat dragster motorcycle/i);
  assert.match(prompt01, /COMPLETELY DISCARDING Reference 01’s original paint color/i);
  assert.match(prompt01, /PREDOMINANT COLOR & HARDWARE RE-SKINNING FROM Reference 02/i);
  assert.match(prompt01, /brushed light silver aluminum/i);
  assert.match(prompt01, /cobalt-blue/i);
  assert.match(prompt01, /SONY MDR-3R/i);
  assert.match(prompt01, /PRESERVE THE RADICAL EXPOSED RAW MECHANICAL CORE/i);
  assert.doesNotMatch(prompt01, /\bmatte-obsidian\b/i);
  assert.doesNotMatch(prompt01, /\bcopper-metallic\b/i);
  assert.doesNotMatch(prompt01, /no exposed engine block/i);
  assert.match(prompt01, /no copying the original donor vehicle paint color from Reference 01/i);
});

test('140. Multi-vehicle Hi-Tech gallery, Creative Variation mode (non-clone Sony integration + Nueva Variación reroll), Product-only distinct prompts, and Free Concept product preservation', () => {
  let proj = createBlankProject(
    'Hi-Tech Variations Studio',
    'Variaciones creativas de vehículos hi-tech con productos Sony',
    '',
    'tech_vehicle_sony_hyperreal',
    'tech_vehicle',
    'motorcycle'
  );

  // 1. Add 2 Hi-Tech Vehicle inspirations -> BOTH stay saved in gallery, second becomes active across all 8 scenes in Creative Variation mode!
  proj = addTechVehicleReference(
    proj,
    { dataUrl: 'data:image/jpeg;base64,HITECH_BIKE_A', fileName: 'hitech_bike_a.jpg' },
    { now: 1700005001 }
  );
  proj = addTechVehicleReference(
    proj,
    { dataUrl: 'data:image/jpeg;base64,HITECH_BIKE_B', fileName: 'hitech_bike_b.jpg' },
    { now: 1700005002 }
  );
  proj = replaceTechVehicleSlotReference(
    proj,
    'product',
    { dataUrl: 'data:image/jpeg;base64,SONY_MDR3R', fileName: 'sony_mdr3r.webp' },
    { now: 1700005003 }
  );

  const lib1 = getTechVehicleLibraryReferences(proj);
  assert.equal(lib1.vehicleRefs.length, 2);
  assert.equal(lib1.activeVehicleRef?.fileName, 'hitech_bike_b.jpg');
  assert.equal(proj.techVehicleVariationMode, 'creative_variation');
  assert.ok(proj.techVehicleVariation);

  // 1-click switch back to Vehicle A -> all 8 scenes immediately target Vehicle A + Product
  const bikeAId = lib1.vehicleRefs.find((r) => r.fileName === 'hitech_bike_a.jpg')!.id;
  proj = selectActiveTechVehicleReference(proj, bikeAId, { now: 1700005004 });
  const lib2 = getTechVehicleLibraryReferences(proj);
  assert.equal(lib2.activeVehicleRef?.fileName, 'hitech_bike_a.jpg');
  assert.equal(
    proj.scenes.every(
      (s) =>
        s.selectedReferenceIds.includes(bikeAId) &&
        s.selectedReferenceIds.includes(lib2.productRef!.id)
    ),
    true
  );

  // Creative Variation prompt MUST NOT clone Reference 01 1:1 and MUST reroll into a distinct variation on 1-click Nueva Variación
  const varPromptA = runAdaptivePromptEngine(proj, proj.scenes[0]).optimizedPrompt;
  assert.match(varPromptA, /CREATIVE HI-TECH VARIATION fusing Reference 01 \+ Reference 02/i);
  assert.match(varPromptA, /DO NOT clone Reference 01 1:1 verbatim/i);
  assert.match(varPromptA, /no rigid 1:1 verbatim clone of Reference 01/i);
  assert.doesNotMatch(varPromptA, /no exposed engine block/i);

  const firstVarId = proj.techVehicleVariation!.id;
  const rerolled = applyTechVehicleVariationConfig(proj, {
    variationMode: 'creative_variation',
    rerollVariation: true,
    now: 1700005005,
  });
  assert.notEqual(rerolled.techVehicleVariation!.id, firstVarId);
  const varPromptB = runAdaptivePromptEngine(rerolled, rerolled.scenes[0]).optimizedPrompt;
  assert.notEqual(varPromptA, varPromptB);

  // 2. Product-only mode (remove all vehicle references): MUST compile a Product-Driven Original Prototype (NOT fallback generic black bullet-nose!)
  let productOnlyProj = removeTechVehicleReference(rerolled, bikeAId, { now: 1700005006 });
  const remainingVehId = getTechVehicleLibraryReferences(productOnlyProj).activeVehicleRef!.id;
  productOnlyProj = removeTechVehicleReference(productOnlyProj, remainingVehId, { now: 1700005007 });
  assert.equal(getTechVehicleLibraryReferences(productOnlyProj).vehicleRefs.length, 0);

  const productOnlySynced = applyTechVehicleFusionProfileToProject(
    productOnlyProj,
    {
      analyzedAt: 1700005008,
      detectedSubtype: 'motorcycle',
      vehicleSummaryEs: 'Chasis abierto de aluminio cepillado con arco superior y ruedas turbina azul cobalto',
      vehicleMorphologyEn:
        'lightweight open brushed-aluminum arched exoskeleton motorcycle with circular perforated speaker-disc hub wheels and exposed cobalt-blue acoustic side modules',
      hasExposedMechanics: true,
      productNameEs: 'Sony MDR-3R Plata + Azul Cobalto',
      productBrandMark: 'SONY MDR-3R',
      productDominantColorEn: 'brushed light silver aluminum (#CFD5DC) and vibrant cobalt-blue (#3B75A9)',
      productMaterialsEn: 'stamped silver aluminum bands and textured cobalt-blue acoustic foam pads',
      productHardwareMotifsEn: 'dot-matrix speaker perforations and stepped metal adjustment rails',
      paletteColors: [
        { name: 'Plata aluminio', hex: '#CFD5DC', usage: 'Chasis principal' },
        { name: 'Azul cobalto', hex: '#3B75A9', usage: 'Acentos' },
        { name: 'Gris claro', hex: '#A6AEB8', usage: 'Carcasas' },
        { name: 'Carbón', hex: '#1F2328', usage: 'Neumáticos' },
        { name: 'Blanco R&D', hex: '#E6EAEF', usage: 'Hangar' },
      ],
    },
    1700005008
  );

  const productOnlyPrompt = runAdaptivePromptEngine(
    productOnlySynced,
    productOnlySynced.scenes[0]
  ).optimizedPrompt;
  assert.match(productOnlyPrompt, /COMPLETELY ORIGINAL futuristic experimental prototype motorcycle engineered directly from Reference 01/i);
  assert.match(productOnlyPrompt, /brushed light silver aluminum/i);
  assert.match(productOnlyPrompt, /cobalt-blue/i);
  assert.match(productOnlyPrompt, /no generic repeat smooth black bullet-nose sportbike silhouette/i);
  assert.doesNotMatch(productOnlyPrompt, /\bmatte-obsidian\b/i);

  // 3. Adding optional Product inside Free Concept mode MUST keep `techVehicleMode === 'free_concept'`!
  const freeModeProj = applyTechVehicleStudioConfig(productOnlySynced, {
    mode: 'free_concept',
    subtype: 'motorcycle',
    rerollConcept: true,
    now: 1700005010,
  });
  assert.equal(freeModeProj.techVehicleMode, 'free_concept');
  const freeWithProd = replaceTechVehicleSlotReference(
    freeModeProj,
    'product',
    { dataUrl: 'data:image/jpeg;base64,SONY_WH1000', fileName: 'sony_wh1000.jpg' },
    { now: 1700005011 }
  );
  assert.equal(freeWithProd.techVehicleMode, 'free_concept');
  assert.ok(getTechVehicleSlotReferences(freeWithProd).productRef);
});

test('141. Approved Hero Image Continuity Lock: Scene 03 (rear detail) and Scene 08 (overhead rear) NEVER hallucinate enclosed rear wheel shrouds or zero-gap tails when Hero is locked as Reference 01', () => {
  let proj = createBlankProject(
    'MDR-3R Hero Continuity Test',
    'Moto plata azul MDR-3R con llanta delantera carenada y llanta trasera abierta de 5 radios',
    '',
    'tech_vehicle_sony_hyperreal',
    'tech_vehicle',
    'motorcycle'
  );
  proj = addTechVehicleReference(
    proj,
    { dataUrl: 'data:image/jpeg;base64,HITECH_INSP', fileName: 'hitech_insp.jpg' },
    { now: 1700006001 }
  );
  proj = replaceTechVehicleSlotReference(
    proj,
    'product',
    { dataUrl: 'data:image/jpeg;base64,SONY_MDR3R', fileName: 'sony_mdr3r.webp' },
    { now: 1700006002 }
  );

  // Lock Scene 01 approved Hero image (front wheel shrouded w/ MDR-3R speaker, rear wheel OPEN 5-spoke w/ chain & exposed subframe)
  const locked = applyTechVehicleHeroToFollowupScenes(
    proj,
    proj.scenes[0],
    {
      id: 'ver_hero_mdr3r',
      label: 'v1',
      dataUrl: 'data:image/jpeg;base64,HERO_MDR3R_APPROVED',
      fileName: 'hero_mdr3r.jpg',
      uploadedAt: 1700006003,
      notes: 'Approved Scene 01 Hero',
    },
    1700006004
  ).updatedProject;

  const scene03Prompt = runAdaptivePromptEngine(locked, locked.scenes[2]).optimizedPrompt;
  const scene08Prompt = runAdaptivePromptEngine(locked, locked.scenes[7]).optimizedPrompt;

  // Scene 03 MUST enforce pixel-faithful wheel/subframe continuity and NEVER order Flow to shroud the rear wheel or ban open subframes!
  assert.match(scene03Prompt, /STRICT PIXEL-FAITHFUL COMPONENT CONTINUITY WITH Reference 01/i);
  assert.match(scene03Prompt, /keep open spoked\/exposed wheels OPEN and shrouded wheels SHROUDED/i);
  assert.match(scene03Prompt, /no altering the front or rear wheel design, adding unrequested wheel shrouds/i);
  assert.doesNotMatch(scene03Prompt, /shroud encasing the rear wheel/i);
  assert.doesNotMatch(scene03Prompt, /solid enclosed rear wheel volume/i);
  assert.doesNotMatch(scene03Prompt, /zero under-seat gap/i);
  assert.doesNotMatch(scene03Prompt, /no exposed engine block/i);
  assert.doesNotMatch(scene03Prompt, /no open tubular frame gaps/i);
  assert.doesNotMatch(scene03Prompt, /no open gap under the seat/i);

  // Scene 08 overhead rear MUST ALSO strip "solid shrouded rear wheel" and enforce Hero wheel fidelity!
  assert.match(scene08Prompt, /STRICT PIXEL-FAITHFUL COMPONENT CONTINUITY WITH Reference 01/i);
  assert.doesNotMatch(scene08Prompt, /solid shrouded rear wheel/i);
  assert.doesNotMatch(scene08Prompt, /enclosed tail cowl/i);
  assert.doesNotMatch(scene08Prompt, /no exposed engine block/i);
});

test('142) Automated Visual Continuity Checker detects locked DNA drift in real time and applies 1-click quick fixes cleanly', () => {
  const baseProject = createBlankProject('Continuity Audit Test');
  const masterRefId = 'ref_master_audit';
  const charRefId = 'ref_char_audit';
  const paletteRefId = 'ref_palette_audit';
  const archivedRefId = 'ref_archived_audit';

  const project: Project = {
    ...baseProject,
    visualDna: {
      ...baseProject.visualDna,
      artisticStyle: 'Photorealistic sci-fi cinematography on 35mm film',
      architecturalLanguage: 'Bright white industrial R&D test hangar with steel trusses',
      characterDesign: 'Masked hooded nomad with obscured face in silver ceramic visor',
      environmentalDesign: 'Clean white industrial R&D workshop hangar bay',
      materialsAndTextures: 'Matte brushed titanium and raw anodized aluminum',
      colorPalette: [
        { id: 'sw_1', name: 'Brushed Silver', hex: '#C8CDD5', usage: 'Primary metallic body' },
        { id: 'sw_2', name: 'Matte White', hex: '#E6E8EB', usage: 'Clean hangar shell' },
        { id: 'sw_3', name: 'Cool Slate', hex: '#6B7280', usage: 'Structural joints' },
        { id: 'sw_4', name: 'Muted Cobalt', hex: '#2563EB', usage: 'Product accent' },
      ],
      colorGrading: 'Neutral daylight studio grading with clean silver highlights',
      saturationAndContrast: 'Controlled desaturated low-saturation natural contrast',
      lightingDirectionIntensity: 'Bright diffused cool daylight LED workshop lighting from overhead skylights',
      atmosphericDensity: 'Clear crisp indoor air with zero fog',
      filmGrain: 'Subtle organic 35mm film grain',
      photographicTreatment: 'Anamorphic 35mm documentary realism',
      visualRestrictions: 'No neon lights, no parked trucks, no cartoon shading',
    },
    lockedDna: {
      ...baseProject.lockedDna,
      artisticStyle: true,
      architecturalLanguage: true,
      characterDesign: true,
      environmentalDesign: true,
      materialsAndTextures: true,
      colorPalette: true,
      colorGrading: true,
      saturationAndContrast: true,
      lightingDirectionIntensity: true,
      atmosphericDensity: true,
      filmGrain: true,
      photographicTreatment: true,
      visualRestrictions: true,
    },
    references: [
      {
        id: masterRefId,
        name: 'Master Hangar Reference',
        category: 'master',
        role: 'architecture',
        priority: 1,
        dataUrl: 'data:image/jpeg;base64,MASTER',
        fileName: 'master.jpg',
        mimeType: 'image/jpeg',
        description: 'Bright white industrial R&D hangar bay with brushed silver surfaces',
        uploadedAt: 1700007001,
      },
      {
        id: charRefId,
        name: 'Masked Nomad Identity',
        category: 'characters',
        role: 'character',
        priority: 1,
        dataUrl: 'data:image/jpeg;base64,CHAR',
        fileName: 'char.jpg',
        mimeType: 'image/jpeg',
        description: 'Masked hooded nomad with silver visor',
        uploadedAt: 1700007002,
      },
      {
        id: paletteRefId,
        name: 'Sony Silver & Cobalt Palette',
        category: 'color_palette',
        role: 'aesthetic',
        priority: 2,
        dataUrl: 'data:image/jpeg;base64,PALETTE',
        fileName: 'palette.jpg',
        mimeType: 'image/jpeg',
        description: 'Brushed silver and muted cobalt industrial palette',
        uploadedAt: 1700007003,
      },
      {
        id: archivedRefId,
        name: 'Old Archived Draft',
        category: 'atmosphere',
        role: 'aesthetic',
        priority: 3,
        dataUrl: 'data:image/jpeg;base64,OLD',
        fileName: 'old.jpg',
        mimeType: 'image/jpeg',
        description: 'Deprecated reference',
        archived: true,
        uploadedAt: 1700007004,
      },
    ],
  };

  // 1) Fully aligned scene (including negative clauses that MUST NOT trigger false positives)
  const baseAligned = createNewScene(1, [masterRefId, charRefId, paletteRefId]);
  const alignedEffects = createDefaultCinematicEffectsConfig();
  alignedEffects.filmGrain.enabled = true;
  const alignedScene: Scene = {
    ...baseAligned,
    name: 'Aligned Hangar Wide',
    shotSize: 'wide_shot',
    locationAndEnvironment:
      'Clean white industrial R&D hangar bay, no neon lights, zero parked trucks, no dark cave',
    subjectAction: 'Masked hooded nomad inspecting silver prototype inside bright workshop bay',
    charactersInvolved: 'Masked hooded nomad',
    lighting: 'Bright diffused cool daylight LED workshop lighting from overhead skylights',
    narrativeDescription: 'Clear crisp indoor air, no fog, no neon glow',
    animation: {
      ...baseAligned.animation,
      cinematicEffects: alignedEffects,
    },
  };

  const alignedReport = evaluateSceneVisualContinuity(project, alignedScene);
  assert.equal(alignedReport.overallStatus, 'aligned');
  assert.equal(alignedReport.totalIssues, 0);
  assert.equal(alignedReport.criticalCount, 0);
  assert.equal(alignedReport.warningCount, 0);

  // 2) Drifted scene across lighting, palette, character, environment, film grain, restrictions, and archived ref
  const baseDrifted = createNewScene(2, [archivedRefId]);
  const driftedEffects = createDefaultCinematicEffectsConfig();
  driftedEffects.filmGrain.enabled = false;
  const driftedScene: Scene = {
    ...baseDrifted,
    name: 'Drifted Neon Night Scene',
    shotSize: 'wide_shot',
    locationAndEnvironment: 'Dark volcanic cave with parked trucks and glowing neon lights',
    subjectAction: 'Bare face unmasked traveler standing in hyper-saturated emerald green fog',
    charactersInvolved: 'Bare face unmasked nomad',
    lighting: 'Pitch black low-key night with warm golden hour neon signs',
    narrativeDescription: 'Heavy dense smog and vibrant lime green haze',
    animation: {
      ...baseDrifted.animation,
      cinematicEffects: driftedEffects,
    },
  };

  const driftedReport = evaluateSceneVisualContinuity(project, driftedScene);
  assert.equal(driftedReport.overallStatus, 'critical');
  assert.ok(driftedReport.criticalCount >= 3, 'Expected multiple critical DNA drift warnings');
  assert.ok(
    driftedReport.warnings.some((w) => w.category === 'lighting'),
    'Expected lighting drift warning'
  );
  assert.ok(
    driftedReport.warnings.some((w) => w.category === 'color'),
    'Expected color palette drift warning'
  );
  assert.ok(
    driftedReport.warnings.some((w) => w.category === 'character'),
    'Expected character identity drift warning'
  );
  assert.ok(
    driftedReport.warnings.some((w) => w.category === 'architecture'),
    'Expected environment/architecture drift warning'
  );
  assert.ok(
    driftedReport.warnings.some((w) => w.dnaField === 'visualRestrictions'),
    'Expected locked visual restrictions violation warning'
  );
  assert.ok(
    driftedReport.warnings.some((w) => w.category === 'references'),
    'Expected archived/invalid reference warning'
  );

  // 3) 1-click quick fixes repair lighting, invalid refs, identity ref, palette ref, environment ref, and film grain
  let repairedScene: Scene = driftedScene;
  for (const fixKind of [
    'prune_invalid_refs',
    'sync_lighting',
    'attach_identity_ref',
    'attach_palette_ref',
    'attach_environment_ref',
    'sync_film_grain',
  ] as const) {
    const currentReport = evaluateSceneVisualContinuity(project, repairedScene);
    const matchingWarning = currentReport.warnings.find((w) => w.quickFix?.kind === fixKind);
    if (matchingWarning?.quickFix) {
      repairedScene = applyContinuityQuickFix(project, repairedScene, matchingWarning.quickFix);
    }
  }

  assert.equal(
    repairedScene.lighting,
    project.visualDna.lightingDirectionIntensity,
    'sync_lighting must copy locked master lighting'
  );
  assert.ok(
    !repairedScene.selectedReferenceIds.includes(archivedRefId),
    'prune_invalid_refs must remove archived reference'
  );
  assert.ok(
    repairedScene.selectedReferenceIds.includes(charRefId),
    'attach_identity_ref must attach character reference'
  );
  assert.ok(
    repairedScene.selectedReferenceIds.includes(paletteRefId),
    'attach_palette_ref must attach color palette reference'
  );
  assert.ok(
    repairedScene.selectedReferenceIds.includes(masterRefId),
    'attach_environment_ref must attach master environment reference'
  );
  assert.equal(
    repairedScene.animation.cinematicEffects?.filmGrain?.enabled,
    true,
    'sync_film_grain must enable film grain when locked DNA requires 35mm grain'
  );

  // 4) Checklist projection maps critical -> deviation, warning -> review, clean -> consistent
  const projectedCriteria = buildChecklistCriteriaFromReport(driftedReport);
  assert.equal(projectedCriteria.lighting, 'deviation');
  assert.equal(projectedCriteria.character, 'deviation');
  const alignedCriteria = buildChecklistCriteriaFromReport(alignedReport);
  assert.equal(alignedCriteria.lighting, 'consistent');
  assert.equal(alignedCriteria.color, 'consistent');
  assert.equal(alignedCriteria.character, 'consistent');

  // 5) Project with zero locked DNA attributes reports no_locks cleanly
  const unlockedProject: Project = {
    ...project,
    lockedDna: Object.fromEntries(
      Object.keys(project.lockedDna).map((k) => [k, false])
    ) as Project['lockedDna'],
  };
  const unlockedReport = evaluateSceneVisualContinuity(unlockedProject, alignedScene);
  assert.equal(unlockedReport.overallStatus, 'no_locks');
  assert.equal(unlockedReport.lockedFieldCount, 0);
});

test('143) Hi-Tech Studio Subtle Variation + Front-Wheel Headphone Earcup Shroud + Custom Integration Note compile cleanly and defer to Hero continuity once Scene 01 is locked', () => {
  let proj = createBlankProject('Moto MDR-3R Earcup Wheel Test', 'tech_vehicle');
  proj = applyTechVehicleMasterTemplateToProject(proj, 'motorcycle', 1700008000);
  proj = replaceTechVehicleSlotReference(
    proj,
    'vehicle',
    { dataUrl: 'data:image/jpeg;base64,CAFE_RACER', fileName: 'cafe_racer.jpg' },
    { now: 1700008001 }
  );
  proj = replaceTechVehicleSlotReference(
    proj,
    'product',
    { dataUrl: 'data:image/jpeg;base64,SONY_MDR3R', fileName: 'sony_mdr3r.webp' },
    { now: 1700008002 }
  );

  // Enable Subtle Variation + Front-Wheel Earcup Cover + Custom Note
  proj = applyTechVehicleVariationConfig(proj, {
    variationMode: 'subtle_variation',
    frontWheelEarcup: true,
    customFusionNote: 'keep rear wheel open spoked with subtle tank bevel refinements',
    now: 1700008003,
  });

  assert.equal(proj.techVehicleVariationMode, 'subtle_variation');
  assert.equal(proj.techVehicleFrontWheelEarcup, true);
  assert.ok(proj.techVehicleVariation?.id.startsWith('tv_svar__'));

  const scene01Prompt = runAdaptivePromptEngine(proj, proj.scenes[0]).optimizedPrompt;
  assert.match(scene01Prompt, /SUBTLE HI-TECH EVOLUTION/i);
  assert.match(scene01Prompt, /TASTEFUL SUBTLE DESIGN VARIATIONS/i);
  assert.match(scene01Prompt, /NOT an exact 1:1 identical clone/i);
  assert.match(scene01Prompt, /SIGNATURE FRONT WHEEL EARCUP SHROUD/i);
  assert.match(scene01Prompt, /ONE OF THE HEADPHONE EARCUPS of Reference 02/i);
  assert.match(scene01Prompt, /keeping the rear wheel naturally matched/i);
  assert.match(scene01Prompt, /CUSTOM INTEGRATION DIRECTIVE:.*keep rear wheel open spoked/i);
  assert.match(
    scene01Prompt,
    /no bare uncovered conventional spoked front wheel/i
  );

  // Rerolling Subtle Variation yields a distinct subtle variation preset
  const firstVarId = proj.techVehicleVariation?.id;
  const rerolled = applyTechVehicleVariationConfig(proj, {
    variationMode: 'subtle_variation',
    rerollVariation: true,
    now: 1700008004,
  });
  assert.notEqual(rerolled.techVehicleVariation?.id, firstVarId);
  assert.ok(rerolled.techVehicleVariation?.id.startsWith('tv_svar__'));
  assert.equal(rerolled.techVehicleFrontWheelEarcup, true);

  // Once Scene 01 Hero is locked, Scene 03 rear detail obeys strict pixel-faithful Hero continuity
  const locked = applyTechVehicleHeroToFollowupScenes(
    rerolled,
    rerolled.scenes[0],
    {
      id: 'ver_hero_earcup_front',
      label: 'v1',
      dataUrl: 'data:image/jpeg;base64,HERO_EARCUP_FRONT',
      fileName: 'hero_earcup_front.jpg',
      uploadedAt: 1700008005,
      notes: 'Hero with front wheel earcup shroud',
    },
    1700008006
  ).updatedProject;

  const scene03Prompt = runAdaptivePromptEngine(locked, locked.scenes[2]).optimizedPrompt;
  assert.match(scene03Prompt, /STRICT PIXEL-FAITHFUL COMPONENT CONTINUITY WITH Reference 01/i);
  assert.doesNotMatch(scene03Prompt, /SIGNATURE FRONT WHEEL EARCUP SHROUD/i);
});

test('144. Scene 06 compiles as Extreme Close-Up on motorcycle rear wheel shock absorber (moto) or steering wheel (car) without console takeover, Scene 07 preserves Contrapicado llanta delantera, and animation camera movement stays ultra-subtle', () => {
  // 1) Motorcycle Scene 06 -> Extreme Close-Up macro del amortiguador trasero; Scene 07 -> Contrapicado llanta delantera
  let motoProj = createBlankProject(
    'Moto Brake ECU Test',
    'Moto hi-tech Sony',
    '',
    'tech_vehicle_sony_hyperreal',
    'tech_vehicle',
    'motorcycle'
  );
  motoProj = applyTechVehicleMasterTemplateToProject(motoProj, 'motorcycle', 1700009000);
  motoProj = replaceTechVehicleSlotReference(
    motoProj,
    'product',
    { dataUrl: 'data:image/jpeg;base64,SONY_XM4', fileName: 'sony_xm4.jpg' },
    { now: 1700009001 }
  );

  // Attach Storyboard versions on Esc 01 (Hero), Esc 02 (Front), Esc 05 (Console), Esc 06 (Rear Shock), and Esc 08 (Rear 3/4)
  motoProj = {
    ...motoProj,
    scenes: motoProj.scenes.map((s) =>
      s.number === 1 || s.number === 2 || s.number === 5 || s.number === 6 || s.number === 8
        ? {
            ...s,
            versions: [
              {
                id: `ver_m_${s.number}`,
                label: 'v1',
                dataUrl: `data:image/jpeg;base64,MOTO_ESC_${s.number}`,
                fileName: `moto_${s.number}.jpg`,
                uploadedAt: 1700009010 + s.number,
                notes: `Esc ${s.number}`,
              },
            ],
            activeVersionId: `ver_m_${s.number}`,
          }
        : s
    ),
  };

  const syncedMoto = syncTechVehicleStoryboardContinuity(motoProj, 1700009020).updatedProject;
  const motoScene6 = syncedMoto.scenes[5];
  const motoScene7 = syncedMoto.scenes[6];
  const esc01RefId = syncedMoto.scenes[0].versions[0].promotedToReferenceId!;
  const esc02RefId = syncedMoto.scenes[1].versions[0].promotedToReferenceId!;
  const esc08RefId = syncedMoto.scenes[7].versions[0].promotedToReferenceId!;

  // Scene 06 (amortiguador trasero / monoshock) -> Extreme Close-Up macro anchored by Hero Esc 01 + Rear Esc 08
  assert.equal(motoScene6.shotSize, 'extreme_close_up');
  assert.match(motoScene6.name, /Extreme Close-Up.*amortiguador trasero/i);
  assert.equal(motoScene6.selectedReferenceIds[0], esc01RefId);
  assert.equal(motoScene6.selectedReferenceIds[1], esc08RefId);
  const motoScene6Prompt = runAdaptivePromptEngine(syncedMoto, motoScene6).optimizedPrompt;
  assert.match(motoScene6Prompt, /Hyper-realistic macro mechanical continuity/i);
  assert.match(motoScene6Prompt, /EXTREME CLOSE-UP \(100mm macro/i);
  assert.match(motoScene6Prompt, /rear wheel coilover monoshock absorber/i);
  assert.match(motoScene6Prompt, /preload adjustment collars/i);
  assert.match(motoScene6Prompt, /billet rear swingarm linkage/i);
  assert.match(motoScene6Prompt, /no Sony tank console or front brake lever hijacking the rear shock absorber macro frame/i);
  assert.doesNotMatch(motoScene6Prompt, /NEVER omit or simplify this Sony console into a blank surface/i);
  assert.doesNotMatch(motoScene6Prompt, /no blank empty fuel tank without the recessed Sony console/i);
  assert.doesNotMatch(motoScene6Prompt, /no altering the front or rear wheel design/i);
  assert.equal((motoScene6Prompt.match(/no other vehicles\b/gi) ?? []).length, 1);

  const motoScene6Anim = buildContextualAnimationPrompt(syncedMoto, motoScene6).prompt;
  assert.match(motoScene6Anim, /rear wheel coilover shock absorber and swingarm linkage/i);

  // Verify legacy brake Scene 06 projects auto-migrate cleanly to rear shock absorber macro
  const legacyBrakeProj = {
    ...syncedMoto,
    scenes: syncedMoto.scenes.map((s) =>
      s.number === 6
        ? {
            ...s,
            name: 'Extreme Close-Up del freno de la moto (bomba y palanca)',
            customDirectionBrief: 'Extreme Close-Up freno',
            narrativeDescription: 'hydraulic front brake assembly',
          }
        : s
    ),
  };
  const migrated = migrateMotoScene6BrakeToRearShock(legacyBrakeProj, 1700009025);
  assert.equal(migrated.changed, true);
  assert.match(migrated.project.scenes[5].name, /amortiguador trasero/i);
  assert.equal(migrated.project.scenes[5].selectedReferenceIds[0], esc01RefId);
  assert.equal(migrated.project.scenes[5].selectedReferenceIds[1], esc08RefId);

  // Scene 07 stays Contrapicado llanta delantera anchored by Hero Esc 01 + Front Esc 02 with clean low-angle camera orbit
  assert.equal(motoScene7.shotSize, 'close_up');
  assert.equal(motoScene7.cameraAngle, 'Contrapicado');
  assert.match(motoScene7.name, /contrapicado.*llanta delantera/i);
  assert.equal(motoScene7.animation.cameraMovement, 'orbit');
  assert.equal(motoScene7.animation.intensity, 'dynamic');
  assert.equal(motoScene7.selectedReferenceIds[0], esc01RefId);
  assert.equal(motoScene7.selectedReferenceIds[1], esc02RefId);
  const motoScene7Prompt = runAdaptivePromptEngine(syncedMoto, motoScene7).optimizedPrompt;
  assert.match(motoScene7Prompt, /front tire/i);
  assert.doesNotMatch(motoScene7Prompt, /Hyper-realistic macro mechanical continuity/i);

  // Scene 07 -> Continuous uninterrupted low-angle curved glide with front headlight + product plate lock (<760 chars), zero brisk/whip-blur triggers
  const motoScene7Anim = buildContextualAnimationPrompt(syncedMoto, motoScene7).prompt;
  assert.match(motoScene7Anim, /^In one continuous, uninterrupted shot, the camera glides smoothly at a low angle along a gentle curve around the front three-quarter view of the parked custom concept motorcycle/i);
  assert.match(motoScene7Anim, /keeping the front headlight and lower nose in view, easing gently to a steady stop/i);
  assert.match(motoScene7Anim, /The custom concept motorcycle and all visible parts stay completely still, solid, and unchanged in place inside the white hangar; only the camera moves/i);
  assert.match(motoScene7Anim, /clean bright white rectangular multi-element LED headlight bar and the recessed dark matte badge plate directly underneath reading "Moto Brake ECU Test"/i);
  assert.match(motoScene7Anim, /Audio: completely silent video with zero audio track; strictly no ambient sound/i);
  assert.doesNotMatch(motoScene7Anim, /\b(robotic-arm|robotic arm|camera arm|gimbal|crane|jib|slider|tripod|brisk|accelerates|speed-ramp|tire drops|wheel rotation|wheel spin|wheel hub|rolling|sliding|engine|stand|sculpture|ceiling lights sweep|reflections glide)\b/i);
  assert.doesNotMatch(motoScene7Anim, /No exposed engine block|No showroom superbike|Trucks; Vans/i);
  assert.ok(motoScene7Anim.length < 760, `Expected concise camera-only Veo 3 prompt with front plate lock (<760 chars), got ${motoScene7Anim.length}`);

  // Scene 08 -> Continuous uninterrupted rear curved glide (<600 chars), stays behind rear three-quarter angle with zero whip-blur or over-rotation triggers
  const motoScene8 = syncedMoto.scenes[7];
  assert.equal(motoScene8.animation.cameraMovement, 'orbit');
  assert.equal(motoScene8.animation.intensity, 'dynamic');
  const motoScene8Anim = buildContextualAnimationPrompt(syncedMoto, motoScene8).prompt;
  assert.match(motoScene8Anim, /^In one continuous, uninterrupted shot, the camera glides smoothly closer and slightly higher along a gentle curve staying behind the rear three-quarter angle of the parked custom concept motorcycle/i);
  assert.match(motoScene8Anim, /easing gently to a steady stop/i);
  assert.match(motoScene8Anim, /The custom concept motorcycle and all visible parts stay completely still, solid, and unchanged in place inside the white hangar; only the camera moves/i);
  assert.doesNotMatch(motoScene8Anim, /toward the front|toward the right side|brisk|accelerates|speed-ramp/i);
  assert.doesNotMatch(motoScene8Anim, /\b(robotic-arm|robotic arm|camera arm|gimbal|crane|jib|slider|tripod|wheel rotation|wheel spin|wheel hub|rolling|sliding|engine|stand|sculpture|ceiling lights sweep|reflections glide)\b/i);
  assert.doesNotMatch(motoScene8Anim, /No exposed engine block|No showroom superbike|Trucks; Vans/i);
  assert.ok(motoScene8Anim.length < 600, `Expected ultra-minimal camera-only Veo 3 prompt (<600 chars), got ${motoScene8Anim.length}`);
  assert.match(motoScene8Anim, /Audio: completely silent video with zero audio track; strictly no ambient sound/i);

  // 2) Automobile Scene 06 -> Extreme Close-Up del volante; Scene 07 -> Contrapicado llanta delantera (auto)
  const syncedCar = applyTechVehicleMasterTemplateToProject(syncedMoto, 'car', 1700009030);
  const carScene6 = syncedCar.scenes[5];
  const carScene7 = syncedCar.scenes[6];

  assert.equal(carScene6.shotSize, 'extreme_close_up');
  assert.match(carScene6.name, /Extreme Close-Up.*volante/i);
  assert.equal(carScene7.shotSize, 'close_up');
  assert.equal(carScene7.cameraAngle, 'Contrapicado');
  assert.match(carScene7.name, /contrapicado.*llanta delantera/i);

  const carScene6Prompt = runAdaptivePromptEngine(syncedCar, carScene6).optimizedPrompt;
  assert.match(carScene6Prompt, /Hyper-realistic macro steering continuity/i);
  assert.match(carScene6Prompt, /yoke steering wheel/i);
  assert.match(carScene6Prompt, /NEVER pull back to reveal the center console or full cabin/i);
  assert.match(carScene6Prompt, /no center console hijacking the macro steering wheel frame/i);
  assert.doesNotMatch(carScene6Prompt, /NEVER omit or simplify this Sony console into a blank surface/i);
  assert.doesNotMatch(carScene6Prompt, /no blank generic dashboard without the recessed Sony center console/i);
  assert.doesNotMatch(carScene6Prompt, /\b(motorcycle|manubrio|handlebar)\b/i);
});

test('145. Automated Pre-Generation Visual Continuity Auditing module detects scene parameter drift, missing Hero ref, lens conflicts, manual prompt desync, and repairs cleanly in 1 click', () => {
  let techProj = createBlankProject(
    'Moto Audit Pre-Gen',
    'Auditoría previa a generación',
    '',
    'blank_custom',
    'tech_vehicle'
  );
  techProj = applyTechVehicleMasterTemplateToProject(techProj, 'motorcycle', 1700009500);

  // Add a locked Hero Scene 01 reference to the library
  const heroRef = {
    id: 'ref_hero_01',
    category: 'approved_scenes' as const,
    role: 'character' as const,
    name: 'Escena 01 — Hero 9:16 aprobado',
    description: 'Approved Scene 01 Hero 9:16 prototype anchor',
    priority: 5 as const,
    dataUrl: 'data:image/jpeg;base64,HERO01',
    fileName: 'hero_01.jpg',
    mimeType: 'image/jpeg',
    uploadedAt: 1700009501,
    sourceSceneNumber: 1,
  };
  techProj = {
    ...techProj,
    references: [heroRef],
    lockedDna: {
      ...techProj.lockedDna,
      lightingDirectionIntensity: true,
      architecturalLanguage: true,
      environmentalDesign: true,
    },
  };

  // Introduce multiple pre-generation continuity drifts on Scene 07
  const driftedScene7: Scene = {
    ...techProj.scenes[6],
    aspectRatio: '16:9',
    shotSize: 'extreme_close_up',
    focalLength: '18mm Ultra gran angular',
    locationAndEnvironment: '',
    selectedReferenceIds: [],
    generatedPrompt: 'Old manually edited stale prompt text',
    isPromptManuallyEdited: true,
  };
  const projectWithDrift: Project = {
    ...techProj,
    scenes: techProj.scenes.map((s) => (s.id === driftedScene7.id ? driftedScene7 : s)),
  };

  const audit = evaluateSceneVisualContinuity(projectWithDrift, driftedScene7);
  assert.equal(audit.overallStatus, 'critical');
  assert.equal(audit.preGenerationReadiness, 'action_required');
  assert.ok(audit.dnaAttributeAudit.some((r) => r.field === 'lightingDirectionIntensity' && r.isLocked));
  assert.ok(audit.warnings.some((w) => w.id === 'tech_vehicle_hero_ref_missing'));
  assert.ok(audit.warnings.some((w) => w.id === 'scene_param_aspect_ratio_drift'));
  assert.ok(audit.warnings.some((w) => w.id === 'scene_param_lens_shot_mismatch_wide_macro'));
  assert.ok(audit.warnings.some((w) => w.id === 'scene_param_environment_missing'));
  assert.ok(audit.warnings.some((w) => w.id === 'scene_param_manual_prompt_override'));
  assert.ok(audit.fixableIssueCount >= 4);

  // Project-wide cross-scene audit catches Scene 07 critical status
  const projectAudit = evaluateProjectVisualContinuity(projectWithDrift);
  assert.equal(projectAudit.totalScenes, 8);
  assert.equal(projectAudit.preGenerationReadiness, 'action_required');
  assert.ok(projectAudit.totalCriticalCount >= 2);

  // 1-click auto-fix repairs aspect ratio, Hero reference, empty environment, and manual override
  const { updatedScene: repairedScene7, appliedCount } = applyAllContinuityQuickFixes(
    projectWithDrift,
    driftedScene7
  );
  assert.ok(appliedCount >= 4);
  assert.equal(repairedScene7.aspectRatio, '9:16');
  assert.ok(repairedScene7.selectedReferenceIds.includes(heroRef.id));
  assert.ok(repairedScene7.locationAndEnvironment.length > 20);
  assert.equal(repairedScene7.isPromptManuallyEdited, false);

  const postFixAudit = evaluateSceneVisualContinuity(projectWithDrift, repairedScene7);
  assert.equal(postFixAudit.criticalCount, 0);
  assert.ok(!postFixAudit.warnings.some((w) => w.id === 'tech_vehicle_hero_ref_missing'));
  assert.ok(!postFixAudit.warnings.some((w) => w.id === 'scene_param_aspect_ratio_drift'));
  assert.ok(!postFixAudit.warnings.some((w) => w.id === 'scene_param_manual_prompt_override'));
});

test('146. Canonical Sony Product Name (= project.name) & Front Headlight/Plate Rule lock across Visual DNA, 8-scene template, image prompts, and Scene 01/02/07 Veo 3 video prompts', () => {
  assert.equal(resolveTechVehicleSonyProductName('WH-1000XM4'), 'WH-1000XM4');
  assert.equal(resolveTechVehicleSonyProductName('  SRS-XB43  '), 'SRS-XB43');
  assert.equal(resolveTechVehicleSonyProductName(''), 'SONY');
  assert.equal(resolveTechVehicleSonyProductName('Nuevo proyecto'), 'SONY');

  // 1) New tech_vehicle project named "WH-1000XM4" automatically stamps WH-1000XM4 into Visual DNA and Scenes 01/02/07
  let xm4Proj = createBlankProject(
    'WH-1000XM4',
    'Moto conceptual Sony WH-1000XM4',
    '',
    'tech_vehicle_sony_hyperreal',
    'tech_vehicle',
    'motorcycle'
  );
  assert.match(xm4Proj.visualDna.visualGenre, /Sony Product:\s*WH-1000XM4/);
  assert.match(
    xm4Proj.visualDna.materialsAndTextures,
    /clean bright white rectangular multi-element LED headlight bar[\s\S]*reading "WH-1000XM4"/i
  );

  // Applying the master template stays idempotent and keeps WH-1000XM4 locked in Visual DNA & Scenes 01, 02, 07
  xm4Proj = applyTechVehicleMasterTemplateToProject(xm4Proj, 'motorcycle', 1700010000);
  assert.equal((xm4Proj.visualDna.visualGenre.match(/Sony Product:/gi) ?? []).length, 1);
  assert.equal(
    (xm4Proj.visualDna.materialsAndTextures.match(/Front fascia signature:/gi) ?? []).length,
    1
  );
  assert.match(xm4Proj.scenes[0].narrativeDescription, /reading|displaying "WH-1000XM4"/i);
  assert.match(xm4Proj.scenes[1].narrativeDescription, /displaying crisp "WH-1000XM4"/i);
  assert.match(xm4Proj.scenes[6].narrativeDescription, /reading "WH-1000XM4"/i);

  // 2) Image prompt for Scene 01 and Scene 02 enforces the white rectangular LED headlight + under-headlight "WH-1000XM4" plate and forbids text inside the headlight lens
  const imgPrompt01 = runAdaptivePromptEngine(xm4Proj, xm4Proj.scenes[0]).optimizedPrompt;
  assert.match(imgPrompt01, /rectangular multi-element LED headlight bar/i);
  assert.match(imgPrompt01, /WH-1000XM4/);
  assert.match(imgPrompt01, /no SONY text or lettering inside the white rectangular LED headlight lens/i);

  const imgPrompt02 = runAdaptivePromptEngine(xm4Proj, xm4Proj.scenes[1]).optimizedPrompt;
  assert.match(imgPrompt02, /rectangular multi-element LED headlight bar/i);
  assert.match(imgPrompt02, /WH-1000XM4/);

  // 3) Scene 01 Veo 3 video prompt uses continuous front-side curve AND locks the white rectangular LED headlight bar + recessed dark plate reading "WH-1000XM4" (preventing SONY/SONY hallucination!)
  const anim01 = buildContextualAnimationPrompt(xm4Proj, xm4Proj.scenes[0]).prompt;
  assert.match(
    anim01,
    /^In one continuous, uninterrupted shot, the camera glides smoothly forward along a gentle curve toward the front three-quarter angle of the parked custom concept motorcycle at low eye level, easing gently to a steady stop\./i
  );
  assert.match(
    anim01,
    /The custom concept motorcycle and all visible parts stay completely still, solid, and unchanged in place inside the white hangar; only the camera moves\./i
  );
  assert.match(
    anim01,
    /The front nose keeps its clean bright white rectangular multi-element LED headlight bar and the recessed dark matte badge plate directly underneath reading "WH-1000XM4" solid and unchanged\./i
  );
  assert.match(anim01, /Audio: completely silent video with zero audio track/i);
  assert.doesNotMatch(
    anim01,
    /\b(robotic-arm|robotic arm|camera arm|gimbal|crane|jib|slider|tripod|brisk|accelerates|speed-ramp|engine|stand|sculpture|wheel rotation|rolling|sliding)\b/i
  );

  // 4) Rear Scene 03 & Overhead Rear Scene 08 video prompts stay rear-focused (do NOT inject front headlight plate clause!)
  const anim03 = buildContextualAnimationPrompt(xm4Proj, xm4Proj.scenes[2]).prompt;
  assert.doesNotMatch(anim03, /rectangular multi-element LED headlight bar/i);
  assert.ok(anim03.length < 600);

  // 5) Updating DNA via applySonyProductNameToTechVehicleVisualDna cleanly swaps product name on rename with zero duplication
  const renamedDna = applySonyProductNameToTechVehicleVisualDna(xm4Proj.visualDna, 'WH-1000XM5');
  assert.match(renamedDna.visualGenre, /Sony Product:\s*WH-1000XM5/);
  assert.doesNotMatch(renamedDna.visualGenre, /WH-1000XM4/);
  assert.match(renamedDna.materialsAndTextures, /reading "WH-1000XM5"/);
  assert.doesNotMatch(renamedDna.materialsAndTextures, /WH-1000XM4/);
});











