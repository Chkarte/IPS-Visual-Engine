import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  createDefaultAdaptivePromptConfig,
  createDefaultCinematicEffectsConfig,
  createDefaultLockedDna,
  mapLibraryReferenceToDefaultSceneRole,
  REFERENCE_CATEGORIES,
  resolveAutomaticFramingDefinition,
  SCENE_REFERENCE_ROLE_OPTIONS,
  VISUAL_DNA_FIELDS,
} from '../src/data/catalogs';
import { createBlankProject, createNewScene } from '../src/data/seedProject';
import {
  analyzeSubjectIntelligence,
  buildContextualAnimationPrompt,
  cleanPromptPunctuation,
  createDefaultMotionPriorityConfig,
  deduplicateNegativeClausesScopeAware,
  deduplicatePositiveDirectives,
  evaluateInstructionVisibility,
  normalizeToEnglish,
  runAdaptivePromptEngine,
  SUBJECT_CATEGORY_OPTIONS,
} from '../src/services/adaptivePromptEngine';
import { sanitizeImportedProjectReferenceControls } from '../src/services/backupService';
import {
  AdaptivePromptMode,
  Project,
  Scene,
  SubjectCategoryId,
  VisualReference,
} from '../src/types/project';
import {
  buildAbstractArtFixture,
  buildArchitecturalNoPeopleFixture,
  buildCyberpunkAnimeFixture,
  buildProductVizFixture,
  buildSilentCivilizationFixture,
  buildStylized3dFixture,
  buildWatercolorStorybookFixture,
  buildWildlifeFixture,
} from './fixtures/universes';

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
 * Helper fixture: Rust & Soul — Humanoid Robot + Retro Cyberpunk Anime multi-pillar style
 * + multiple robot refs + Character Design Language + mixed human/robot scene.
 */
function buildRustAndSoulRobotFixture(): {
  project: Project;
  robotMediumShot: Scene;
  mixedHumanRobotScene: Scene;
  designLanguageRef: VisualReference;
  identityRef: VisualReference;
  fullBodyMultiRobotRef: VisualReference;
} {
  const project = createBlankProject(
    'Rust & Soul — Mechanical Sector',
    'Retro cyberpunk anime about weathered autonomous service robots in a rain-drenched city.',
    'Melancholic retro-anime mechanical realism.'
  );

  const designLanguageRef = makeRef({
    id: 'ref_robot_design_lang',
    name: 'Rust & Soul Service-Unit Design Sheet',
    category: 'characters',
    role: 'character',
    description:
      'Industrial weathered alloy plating, exposed hydraulic cables, matte enamel decals, precise black ink linework and cel shading across multiple service robot models.',
    uploadedAt: 1700000001000,
  });

  const identityRef = makeRef({
    id: 'ref_robot_k7',
    name: 'Unit K-07 Courier Robot',
    category: 'characters',
    role: 'character',
    description:
      'Specific weathered cobalt-painted delivery robot with single amber optic lens, cracked shoulder stencil "K-07", and bent dorsal antenna.',
    uploadedAt: 1700000002000,
  });

  const fullBodyMultiRobotRef = makeRef({
    id: 'ref_robot_lineup_full',
    name: 'Full-body lineup of three maintenance robots standing in hangar',
    category: 'characters',
    role: 'character',
    description:
      'Full-body wide shot lineup showing three distinct maintenance robots standing head-to-toe inside a repair hangar.',
    uploadedAt: 1700000003000,
  });

  project.references = [designLanguageRef, identityRef, fullBodyMultiRobotRef];
  project.visualDna = {
    artisticStyle:
      'Retro cyberpunk anime, precise black ink linework, detailed cel shading, weathered surface textures and cinematic illustrated realism.',
    visualGenre: 'Cyberpunk neo-noir 2D animation',
    period: 'Near-future industrial megacity',
    architecturalLanguage:
      'Corrugated wet steel walkways, hanging power conduits, flickering transit kiosks, rusted cargo crates',
    characterDesign:
      'Articulated humanoid service robots with weathered painted alloy chassis, optical sensor head units, exposed joint actuators and faded stencil markings',
    environmentalDesign: 'Rain-slicked concrete alleyways, warm tungsten shop vents, drifting steam',
    materialsAndTextures:
      'Chipped industrial enamel, brushed oxidized steel, rubberized cable sheathing, crisp black ink linework',
    colorPalette: [
      { id: 'rs1', name: 'Pizarra nocturna', hex: '#1B222C', usage: 'wet metal shadow base' },
      { id: 'rs2', name: 'Ámbar tungsteno', hex: '#E39B3D', usage: 'optic sensor glow and shop lamps' },
      { id: 'rs3', name: 'Acero oxidado', hex: '#7B6858', usage: 'weathered chassis rust highlights' },
    ],
    colorGrading: 'Muted industrial slate with warm tungsten accents',
    saturationAndContrast: 'Restrained industrial saturation with crisp inked cel contrast',
    lightingDirectionIntensity: 'Overhead rain-diffused sodium and tungsten streetlamps',
    atmosphericDensity: 'Steady night rain and drifting vent steam',
    filmGrain: 'Clean 2D cel animation finish; no heavy photographic noise',
    photographicTreatment: 'Hand-drawn retro anime layout composition',
    visualRestrictions:
      'No organic skin on robotic characters, no 3D CGI plastic rendering, no watermarks, no overlaid text',
  };
  project.lockedDna = {
    ...createDefaultLockedDna(),
    artisticStyle: true,
    characterDesign: true,
  };

  const robotMediumShot: Scene = {
    ...createNewScene(2, [designLanguageRef.id, fullBodyMultiRobotRef.id]),
    id: 'scn_robot_ms',
    name: 'Repair Bay Inspection',
    narrativeDescription:
      'A newly introduced sanitation humanoid robot pauses at a misty alley corner while checking a rusted delivery terminal.',
    charactersInvolved:
      'A solitary weathered olive-drab sanitation humanoid robot with boxy head sensor visor, scratched alloy shoulder plates, and exposed hydraulic cables.',
    locationAndEnvironment:
      'Rain-dampened industrial service corridor with hanging conduits and softly lit repair signage reading "SECTOR 09".',
    subjectAction: 'Standing quietly, tilting its mechanical head slightly toward the terminal.',
    shotSize: 'medium_shot',
    cameraAngle: 'A la altura de los ojos',
    focalLength: '35mm Narrativo estándar',
    depthOfField: 'Moderada (f/4)',
    composition: 'Medium shot head-to-waist framing off-center right with wet industrial depth behind.',
    lighting: 'Cool rain ambient light with warm amber terminal spill.',
    negativeInstructions: 'No organic skin on robotic characters, no 3D CGI plastic rendering.',
    framingControl: {
      enabled: true,
      subjectScale: 'automatic',
      scaleMode: 'unspecified',
      lowerCropBoundary: 'Crop cleanly at the waist / mid-torso; exclude legs and feet',
      subjectPosition: 'right_third',
      headroom: 'balanced',
      negativeSpace: 'balanced',
      backgroundVisibility: 'moderate',
      customInstructions: '',
    },
    referenceControls: {
      [designLanguageRef.id]: {
        role: 'character_design_language',
        priority: 'high',
        instructions: 'Inherit industrial weathered alloy construction, cel shading, and linework system only.',
      },
      [fullBodyMultiRobotRef.id]: {
        role: 'character_design_language',
        priority: 'medium',
        instructions: 'Transfer shared industrial robot design language without copying full-body framing or multiple robots.',
      },
    },
    adaptivePrompt: {
      ...createDefaultAdaptivePromptConfig(),
      promptMode: 'compact',
      modelProfile: 'google_flow_nano_banana',
    },
  };

  const mixedHumanRobotScene: Scene = {
    ...robotMediumShot,
    id: 'scn_mixed_human_robot',
    name: 'Mechanic and Automaton',
    charactersInvolved:
      'A human female workshop mechanic with oil-smudged cheek repairing a weathered humanoid service robot beside her.',
    negativeInstructions:
      'No organic skin on robotic characters, no synthetic plastic skin on the human mechanic, no neon lighting, no oversaturated neon colors, no watermarks, no text watermark.',
  };

  return {
    project,
    robotMediumShot,
    mixedHumanRobotScene,
    designLanguageRef,
    identityRef,
    fullBodyMultiRobotRef,
  };
}

// ============================================================================
// A. UNIVERSAL SUBJECT CLASSIFICATION TESTS
// ============================================================================

test('A1. All 14 universal subject categories are defined and selectable via manual override', () => {
  assert.equal(SUBJECT_CATEGORY_OPTIONS.length, 14);
  const project = createBlankProject('Universal Subject Test');

  for (const opt of SUBJECT_CATEGORY_OPTIONS) {
    const scene: Scene = {
      ...createNewScene(1),
      subjectClassification: { mode: 'manual', primaryCategory: opt.id },
    };
    const profile = analyzeSubjectIntelligence(project, scene);
    assert.equal(profile.primaryCategory, opt.id, `Expected manual override ${opt.id}`);
    assert.equal(profile.isManualOverride, true);
    assert.equal(profile.confidence, 'explicit_manual');
  }
});

test('A2. Humanoid robot is classified as humanoid_robot without biological anatomy assumptions', () => {
  const { project, robotMediumShot } = buildRustAndSoulRobotFixture();
  const profile = analyzeSubjectIntelligence(project, robotMediumShot);
  assert.equal(profile.primaryCategory, 'humanoid_robot');
  assert.equal(profile.hasBiologicalAnatomy, false);
  assert.equal(profile.framingTerminology, 'humanoid_mechanical');

  const res = runAdaptivePromptEngine(project, robotMediumShot, {
    ...createDefaultAdaptivePromptConfig(),
    promptMode: 'compact',
    modelProfile: 'google_flow_nano_banana',
  });
  assert.equal(res.diagnostics.subjectProfile?.primaryCategory, 'humanoid_robot');
  assert.doesNotMatch(res.optimizedPrompt, /\bskin\s+pores\b|\bfacial\s+wrinkles\b/i);
  assert.doesNotMatch(res.optimizedPrompt, /\bhead\/hood\b/i);
});

test('A3. Non-humanoid / animal / product / vehicle / architecture / abstract / multi-subject auto-classification works accurately', () => {
  const wild = buildWildlifeFixture();
  assert.equal(
    analyzeSubjectIntelligence(wild.project, wild.snowLeopardScene).primaryCategory,
    'animal'
  );

  const prod = buildProductVizFixture();
  assert.equal(
    analyzeSubjectIntelligence(prod.project, prod.bottleScene).primaryCategory,
    'product'
  );

  const arch = buildArchitecturalNoPeopleFixture();
  const archCat = analyzeSubjectIntelligence(arch.project, arch.sceneNone).primaryCategory;
  assert.ok(
    archCat === 'architecture' || archCat === 'no_subject' || archCat === 'natural_environment',
    `Expected architectural/no_subject classification, got ${archCat}`
  );

  const abs = buildAbstractArtFixture();
  assert.equal(
    analyzeSubjectIntelligence(abs.project, abs.abstractScene).primaryCategory,
    'abstract_subject'
  );

  const vehProj = createBlankProject('Alpine Rally');
  const vehScene: Scene = {
    ...createNewScene(1),
    charactersInvolved: 'None',
    narrativeDescription: 'Vintage silver sports car speeding along a wet mountain hairpin.',
    locationAndEnvironment: 'Alpine asphalt switchback road with misty pine cliffs.',
  };
  assert.equal(
    analyzeSubjectIntelligence(vehProj, vehScene).primaryCategory,
    'vehicle'
  );

  const { project: rsProj, mixedHumanRobotScene } = buildRustAndSoulRobotFixture();
  const mixedProfile = analyzeSubjectIntelligence(rsProj, mixedHumanRobotScene);
  assert.equal(mixedProfile.subjectCount, 'multiple');
  assert.ok(
    mixedProfile.secondaryCategories.length >= 1,
    'Mixed human + robot scene should report secondary subject category'
  );

  // Uncertain / minimal scene falls back neutrally without fabricating human/biological identity
  const blankProj = createBlankProject('Minimal Neutral');
  const emptyScene = createNewScene(1);
  const neutralProfile = analyzeSubjectIntelligence(blankProj, emptyScene);
  assert.equal(neutralProfile.primaryCategory, 'unknown_custom');
  assert.equal(neutralProfile.hasBiologicalAnatomy, false);
  assert.ok(neutralProfile.diagnosticEs.length > 0);
});

// ============================================================================
// B. CONTEXTUAL VISIBILITY ENGINE TESTS
// ============================================================================

test('B1. Character-free scene suppresses "Preserve the established mask design." across Compact, Balanced, and Full DNA', () => {
  const { project, scene04CloseUp } = buildSilentCivilizationFixture();
  const charFreeScene: Scene = {
    ...scene04CloseUp,
    id: 'scn_silent_arch_empty',
    name: 'Empty Sandstone Sanctuary',
    narrativeDescription: 'Silent weathered sandstone corridor bathed in late afternoon ochre light.',
    charactersInvolved: 'None',
    locationAndEnvironment: 'Ancient carved sandstone archway and dry mineral courtyard floor.',
    subjectAction: 'Completely still uninhabited architectural passage.',
    shotSize: 'wide_shot',
    focalLength: '24mm Gran angular',
    depthOfField: 'Profunda (f/8)',
    negativeInstructions:
      'No saturated colors, neon lighting, glowing eyes. Preserve the established mask design. Strictly no people.',
  };

  for (const promptMode of ['compact', 'balanced', 'full_dna'] as AdaptivePromptMode[]) {
    const res = runAdaptivePromptEngine(project, charFreeScene, {
      ...createDefaultAdaptivePromptConfig(),
      promptMode,
      modelProfile: 'google_flow_nano_banana',
    });
    assert.doesNotMatch(
      res.optimizedPrompt,
      /preserve the established mask design/i,
      `Mode ${promptMode} must suppress mask preservation directive in character-free scene`
    );
    assert.ok(
      res.diagnostics.validationReport.suppressedIrrelevant.some((s) =>
        /mask/i.test(s.detailEs)
      ),
      `Mode ${promptMode} should record suppressed mask preservation directive in diagnostics`
    );
  }
});

test('B2. Rear-facing character suppresses frontal facial/mask microdetail while preserving cloak/silhouette', () => {
  const { project, sceneEwsRear } = buildSilentCivilizationFixture();
  const rearWithMaskDirective: Scene = {
    ...sceneEwsRear,
    shotSize: 'medium_shot',
    negativeInstructions:
      'No neon lighting. Preserve the established mask design. Preserve the weathered linen cloak silhouette.',
  };

  const res = runAdaptivePromptEngine(project, rearWithMaskDirective, {
    ...createDefaultAdaptivePromptConfig(),
    promptMode: 'compact',
    modelProfile: 'google_flow_nano_banana',
  });
  assert.equal(res.diagnostics.visibilityProfile.isRearFacing, true);
  assert.doesNotMatch(res.optimizedPrompt, /dark eye openings/i);
  assert.doesNotMatch(res.optimizedPrompt, /preserve the established mask design/i);
  assert.match(res.optimizedPrompt, /linen cloak|cloak/i);
});

test('B3. Approved-keyframe animation suppresses unseen global architecturalLanguage props (stone spheres, vehicles, banners)', () => {
  const { project, scene04ApprovedKeyframe } = buildSilentCivilizationFixture();
  const projWithGlobalProps: Project = {
    ...project,
    visualDna: {
      ...project.visualDna,
      architecturalLanguage:
        'Monolithic sandstone walls, monumental carved stone spheres resting in open courtyards, ceremonial woven banners, bronze braziers, parked sand-sled vehicles, carved timber benches.',
    },
  };

  const animRes = buildContextualAnimationPrompt(projWithGlobalProps, scene04ApprovedKeyframe);
  assert.equal(animRes.validationReport.sourceKeyframePriorityActive, true);
  assert.doesNotMatch(animRes.prompt, /\bstone spheres\b/i);
  assert.doesNotMatch(animRes.prompt, /\bceremonial woven banners\b/i);
  assert.doesNotMatch(animRes.prompt, /\bparked sand-sled vehicles\b/i);
  assert.doesNotMatch(animRes.prompt, /\bcarved timber benches\b/i);
});

test('B4. Uncertain visibility falls back conservatively without aggressively deleting non-contradictory scene details', () => {
  const blankProj = createBlankProject('Uncertain Visibility Check');
  const scene: Scene = {
    ...createNewScene(1),
    narrativeDescription: 'Soft golden twilight illuminating drifting mist.',
    charactersInvolved: '',
  };
  const framing = resolveAutomaticFramingDefinition(scene, blankProj);
  const res = runAdaptivePromptEngine(blankProj, scene);
  const verdict = evaluateInstructionVisibility(
    'Maintain warm twilight tonal harmony across fine textures',
    res.diagnostics.visibilityProfile,
    res.diagnostics.subjectProfile,
    { source: 'global_dna', sceneContextText: scene.narrativeDescription }
  );
  assert.equal(verdict.keep, true);
  assert.ok(framing.shotCode);
});

// ============================================================================
// C. FRAMING AUTHORITY SYSTEM TESTS
// ============================================================================

test('C1. Framing Authority separates scaleMode="unspecified", lowerCropBoundary, subjectPosition, headroom, and negativeSpace', () => {
  const { project, robotMediumShot } = buildRustAndSoulRobotFixture();
  const res = runAdaptivePromptEngine(project, robotMediumShot, {
    ...createDefaultAdaptivePromptConfig(),
    promptMode: 'balanced',
    modelProfile: 'google_flow_nano_banana',
  });

  // scaleMode: 'unspecified' must NOT inject forced theoretical percentage scale
  assert.doesNotMatch(res.optimizedPrompt, /approximately \d+% of the vertical frame/i);
  // Independent lower crop boundary + right vertical third position + no full-body contradiction on MS
  assert.match(res.optimizedPrompt, /crop cleanly at the waist/i);
  assert.match(res.optimizedPrompt, /right vertical third|right third/i);
  assert.doesNotMatch(res.optimizedPrompt, /\bfull-body\s+composition\b/i);
  assert.match(res.optimizedPrompt, /no full-body framing|never expand into full-body|exclude legs/i);
});

test('C2. Full-body reference against locked Medium Shot triggers explicit framing conflict diagnostic without claiming external model compliance', () => {
  const { project, robotMediumShot } = buildRustAndSoulRobotFixture();
  const res = runAdaptivePromptEngine(project, robotMediumShot, {
    ...createDefaultAdaptivePromptConfig(),
    promptMode: 'compact',
    modelProfile: 'google_flow_nano_banana',
  });

  const framingConflict = res.diagnostics.detectedConflicts.find((c) =>
    c.id.startsWith('conflict_ref_framing_pull_')
  );
  assert.ok(
    framingConflict,
    'Expected reference framing mismatch diagnostic for full-body lineup reference on locked MS'
  );
  assert.match(
    framingConflict.descriptionEs + ' ' + framingConflict.resolutionEs,
    /modelo generativo externo|modelos generativos externos|garantiz/i,
    'Diagnostic must honestly note that external model compliance cannot be guaranteed by text alone'
  );
});

test('C3. Non-humanoid / animal / product / abstract framing adapts terminology without biological body parts', () => {
  const wild = buildWildlifeFixture();
  const wildFraming = resolveAutomaticFramingDefinition(wild.snowLeopardScene, wild.project);
  assert.doesNotMatch(wildFraming.visibleRegionsEn, /\bhuman\b|\bupper shoulders\b/i);
  assert.doesNotMatch(wildFraming.excludedRegionsEn, /No waist,\s*no arms/i);

  const abs = buildAbstractArtFixture();
  const absFraming = resolveAutomaticFramingDefinition(abs.abstractScene, abs.project);
  assert.match(absFraming.visibleRegionsEn, /abstract forms|tonal planes|surface textures/i);
  assert.doesNotMatch(absFraming.visibleRegionsEn, /\bwaist\b|\bshoulders\b|\bhead\b/i);
  assert.match(absFraming.excludedRegionsEn, /No figurative human anatomy/i);
});

// ============================================================================
// D. CHARACTER DESIGN LANGUAGE TESTS
// ============================================================================

test('D1. character_design_language role exists, transfers design system only, and never forces identical face/count/pose', () => {
  const roleOption = SCENE_REFERENCE_ROLE_OPTIONS.find(
    (o) => o.id === 'character_design_language'
  );
  assert.ok(roleOption, 'character_design_language must exist in SCENE_REFERENCE_ROLE_OPTIONS');

  const { project, robotMediumShot, identityRef } = buildRustAndSoulRobotFixture();

  // Existing library 'character' refs MUST NOT be silently migrated away from 'character_identity'
  assert.equal(
    mapLibraryReferenceToDefaultSceneRole(identityRef),
    'character_identity',
    'Default role for existing character references must remain character_identity (no silent migration)'
  );

  for (const promptMode of ['compact', 'balanced', 'full_dna'] as AdaptivePromptMode[]) {
    const res = runAdaptivePromptEngine(project, robotMediumShot, {
      ...createDefaultAdaptivePromptConfig(),
      promptMode,
      modelProfile: 'google_flow_nano_banana',
    });
    assert.match(
      res.optimizedPrompt,
      /design language|design family/i,
      `Mode ${promptMode} must state design language transfer`
    );
    assert.match(
      res.optimizedPrompt,
      /without forcing identical face|do not clone|do not duplicate/i,
      `Mode ${promptMode} must prevent cloning identical identity/face/count from character_design_language ref`
    );
    assert.match(
      res.optimizedPrompt,
      /multi-subject count|multiple subjects/i,
      `Mode ${promptMode} must prevent multi-subject reference from forcing extra subjects`
    );
  }
});

test('D2. character_identity continues to preserve individual identity strictly', () => {
  const { project, robotMediumShot, identityRef } = buildRustAndSoulRobotFixture();
  const identityScene: Scene = {
    ...robotMediumShot,
    selectedReferenceIds: [identityRef.id],
    referenceControls: {
      [identityRef.id]: {
        role: 'character_identity',
        priority: 'high',
        instructions: 'Preserve Unit K-07 cobalt paint, single amber optic, and bent antenna.',
      },
    },
  };
  const res = runAdaptivePromptEngine(project, identityScene, {
    ...createDefaultAdaptivePromptConfig(),
    promptMode: 'balanced',
    modelProfile: 'google_flow_nano_banana',
  });
  assert.match(res.optimizedPrompt, /Unit K-07/i);
  assert.match(res.optimizedPrompt, /character identity/i);
});

// ============================================================================
// E. MOTION PRIORITY LOCK TESTS
// ============================================================================

test('E1. Dolly Out generates prominent MOTION PRIORITY LOCK with physical camera retreat, world-space static subject, and no digital zoom', () => {
  const { project, scene04ApprovedKeyframe } = buildSilentCivilizationFixture();
  const dollyOutScene: Scene = {
    ...scene04ApprovedKeyframe,
    animation: {
      ...scene04ApprovedKeyframe.animation,
      cameraMovement: 'dolly_out',
      cameraNotes: 'Smooth physical dolly pullback revealing the weathered sandstone wall.',
      subjectMovement: 'Standing completely motionless.',
      environmentalMovement: 'Gentle linen robe hem stir and fine drifting mineral dust.',
    },
  };

  const animRes = buildContextualAnimationPrompt(project, dollyOutScene);
  assert.match(animRes.prompt, /MOTION PRIORITY LOCK:/);
  assert.match(animRes.prompt, /backward camera retreat|physical dolly-out/i);
  assert.match(animRes.prompt, /world-space|physically still|remains anchored/i);
  assert.match(animRes.prompt, /no digital zoom-out|no focal-length cropping substitution/i);
  // Prominent placement: MOTION PRIORITY LOCK appears before Visual Continuity & Negative Restrictions
  const mplIdx = animRes.prompt.indexOf('MOTION PRIORITY LOCK:');
  const restrIdx = animRes.prompt.indexOf('MOTION STABILITY & RESTRICTIONS:');
  assert.ok(mplIdx > 0 && restrIdx > mplIdx);
});

test('E2. Dolly In produces explicit physical forward camera advance without digital zoom substitution', () => {
  const { project, sceneEwsRear } = buildSilentCivilizationFixture();
  const animRes = buildContextualAnimationPrompt(project, sceneEwsRear);
  assert.match(animRes.prompt, /DOLLY IN/);
  assert.match(animRes.prompt, /forward camera advance/i);
  assert.match(animRes.prompt, /no digital zoom-in|no focal-length enlargement/i);
});

test('E3. Independent channels allow static primary subject + moving secondary cloth/cables + environmental rain while locking static architecture', () => {
  const { project, robotMediumShot } = buildRustAndSoulRobotFixture();
  const mp = createDefaultMotionPriorityConfig();
  mp.enabled = true;
  mp.camera = 'static';
  mp.cameraLocked = true;
  mp.primarySubject = 'static';
  mp.primarySubjectLocked = true;
  mp.secondarySubject = 'subtle';
  mp.secondarySubjectNotes = 'hanging hydraulic cables and shoulder strap swaying gently in wind';
  mp.environment = 'controlled';
  mp.structure = 'static';
  mp.structureLocked = true;
  mp.lighting = 'static';
  mp.lightingLocked = true;

  const scene: Scene = {
    ...robotMediumShot,
    animation: {
      ...robotMediumShot.animation,
      cameraMovement: 'static',
      subjectMovement: 'Robot chassis remains completely still while hanging cables sway gently.',
      environmentalMovement: 'Steady night rain falling and vent steam drifting slowly.',
      motionPriority: mp,
    },
  };

  const animRes = buildContextualAnimationPrompt(project, scene);
  assert.match(animRes.prompt, /Camera Channel \[LOCKED STATIC\]/i);
  assert.match(animRes.prompt, /Primary Subject Channel \[STATIC/i);
  assert.match(animRes.prompt, /Secondary Subject Channel \[SUBTLE/i);
  assert.match(animRes.prompt, /hydraulic cables/i);
  assert.match(animRes.prompt, /Environment Channel \[CONTROLLED/i);
  assert.match(animRes.prompt, /Structure & Architecture Channel \[STATIC/i);
  assert.match(animRes.prompt, /rain|steam/i);
});

// ============================================================================
// F. SEMANTIC STYLE PRESERVATION TESTS
// ============================================================================

test('F1. Retro cyberpunk anime multi-pillar style retains ALL distinct pillars across Compact, Balanced, and Full DNA', () => {
  const { project, robotMediumShot } = buildRustAndSoulRobotFixture();
  for (const promptMode of ['compact', 'balanced', 'full_dna'] as AdaptivePromptMode[]) {
    const res = runAdaptivePromptEngine(project, robotMediumShot, {
      ...createDefaultAdaptivePromptConfig(),
      promptMode,
      modelProfile: 'google_flow_nano_banana',
    });
    assert.match(res.optimizedPrompt, /retro cyberpunk anime/i, `${promptMode}: retro cyberpunk anime`);
    assert.match(res.optimizedPrompt, /black ink linework/i, `${promptMode}: black ink linework`);
    assert.match(res.optimizedPrompt, /detailed cel shading/i, `${promptMode}: detailed cel shading`);
    assert.match(res.optimizedPrompt, /weathered surface textures/i, `${promptMode}: weathered surface textures`);
    assert.match(
      res.optimizedPrompt,
      /cinematic illustrated realism/i,
      `${promptMode}: cinematic illustrated realism`
    );
  }
});

test('F2. Diverse artistic mediums (watercolor, pixel art, stylized 3D, product viz, abstract) retain core style pillars in Compact Mode', () => {
  const pixelProj = createBlankProject('Bit Odyssey');
  pixelProj.visualDna.artisticStyle =
    '16-bit retro pixel art, crisp dithering, limited nostalgic palette, parallax hand-pixelled backgrounds.';
  const pixelScene: Scene = {
    ...createNewScene(1),
    narrativeDescription: 'Hero adventurer standing on a pixelated cliff at sunset.',
    charactersInvolved: '16-bit pixel art explorer with red cape.',
    shotSize: 'wide_shot',
  };
  const pixelRes = runAdaptivePromptEngine(pixelProj, pixelScene, {
    ...createDefaultAdaptivePromptConfig(),
    promptMode: 'compact',
    modelProfile: 'universal',
  });
  assert.match(pixelRes.optimizedPrompt, /pixel art/i);
  assert.match(pixelRes.optimizedPrompt, /dithering/i);
  assert.match(pixelRes.optimizedPrompt, /hand-pixelled/i);

  const water = buildWatercolorStorybookFixture();
  const waterRes = runAdaptivePromptEngine(water.project, water.storybookScene, {
    ...createDefaultAdaptivePromptConfig(),
    promptMode: 'compact',
  });
  assert.match(waterRes.optimizedPrompt, /watercolor/i);
  assert.match(waterRes.optimizedPrompt, /colored pencil|translucent washes/i);

  const s3d = buildStylized3dFixture();
  const s3dRes = runAdaptivePromptEngine(s3d.project, s3d.stylizedScene, {
    ...createDefaultAdaptivePromptConfig(),
    promptMode: 'compact',
  });
  assert.match(s3dRes.optimizedPrompt, /stylized 3d/i);
  assert.match(s3dRes.optimizedPrompt, /painterly textures/i);
});

// ============================================================================
// G. BILINGUAL NORMALIZATION TESTS
// ============================================================================

test('G1. Spanish optical/technical phrases and palette swatch names normalize cleanly to English in still-image & animation while preserving quoted signage and proper names', () => {
  const opt1 = normalizeToEnglish('24mm Gran Angular, 35mm Narrativo estándar, 200mm Teleobjetivo', 'Óptica');
  assert.doesNotMatch(opt1.normalizedText, /gran angular|narrativo est[aá]ndar|teleobjetivo/i);
  assert.match(opt1.normalizedText, /24mm wide-angle/i);
  assert.match(opt1.normalizedText, /35mm standard/i);
  assert.match(opt1.normalizedText, /200mm telephoto/i);

  const dof = normalizeToEnglish('muy reducida (f/2.8)', 'Profundidad de campo');
  assert.doesNotMatch(dof.normalizedText, /muy reducida/i);
  assert.match(dof.normalizedText, /shallow.*\(f\/2\.8\)/i);

  // Wildlife scene with "200mm Teleobjetivo" and "Muy reducida (f/2.8)"
  const wild = buildWildlifeFixture();
  const wildImg = runAdaptivePromptEngine(wild.project, wild.snowLeopardScene, {
    ...createDefaultAdaptivePromptConfig(),
    promptMode: 'compact',
    modelProfile: 'google_flow_nano_banana',
  });
  assert.doesNotMatch(wildImg.optimizedPrompt, /Teleobjetivo|muy reducida/i);
  assert.match(wildImg.optimizedPrompt, /200mm telephoto/i);

  const wildAnim = buildContextualAnimationPrompt(wild.project, wild.snowLeopardScene);
  assert.doesNotMatch(wildAnim.prompt, /Teleobjetivo|muy reducida/i);

  // Quoted signage ("SECTOR 09", "CAFÉ CENTRAL") and proper names preserved intact
  const quoted = normalizeToEnglish(
    'Estación "CAFÉ CENTRAL" iluminada con 24mm Gran Angular',
    'Entorno'
  );
  assert.match(quoted.normalizedText, /"CAFÉ CENTRAL"/);
  assert.doesNotMatch(quoted.normalizedText, /Gran Angular/i);

  // Spanish palette swatch names normalized cleanly in Rust & Soul
  const { project, robotMediumShot } = buildRustAndSoulRobotFixture();
  const rsImg = runAdaptivePromptEngine(project, robotMediumShot, {
    ...createDefaultAdaptivePromptConfig(),
    promptMode: 'balanced',
    modelProfile: 'google_flow_nano_banana',
  });
  assert.doesNotMatch(rsImg.optimizedPrompt, /Pizarra nocturna|Ámbar tungsteno|Acero oxidado|Narrativo estándar/i);
});

// ============================================================================
// H. REFERENCE AUTHORITY & ISOLATION TESTS
// ============================================================================

test('H1. High-priority non-composition reference never overrides locked composition, and multi-subject reference never copies subject count', () => {
  const { project, robotMediumShot } = buildRustAndSoulRobotFixture();
  const res = runAdaptivePromptEngine(project, robotMediumShot, {
    ...createDefaultAdaptivePromptConfig(),
    promptMode: 'balanced',
    modelProfile: 'google_flow_nano_banana',
  });

  assert.match(res.optimizedPrompt, /never let any reference override locked/i);
  assert.match(res.optimizedPrompt, /high priority.*never grants composition/i);
  assert.match(res.optimizedPrompt, /do not duplicate multiple subjects|multi-subject count/i);
});

// ============================================================================
// I. CROSS-UNIVERSE ISOLATION TESTS
// ============================================================================

test('I1. Seven distinct universes (Silent Civilization, Rust & Soul, Nivi Dreams, Luxury Jungle Retreat, Wildlife, Product Viz, Abstract Art) produce zero cross-universe contamination', () => {
  const silent = buildSilentCivilizationFixture();
  const rust = buildRustAndSoulRobotFixture();
  const cyber = buildCyberpunkAnimeFixture();
  const water = buildWatercolorStorybookFixture();
  const arch = buildArchitecturalNoPeopleFixture();
  const wild = buildWildlifeFixture();
  const prod = buildProductVizFixture();
  const abs = buildAbstractArtFixture();

  const cases = [
    { name: 'SilentCiv', project: silent.project, scene: silent.scene04CloseUp, forbid: [/hydraulic cables/i, /cel shading/i] },
    { name: 'RustAndSoul', project: rust.project, scene: rust.robotMediumShot, forbid: [/ceremonial mask/i, /sandstone/i, /snow leopard/i] },
    { name: 'Cyberpunk', project: cyber.project, scene: cyber.rainyAlleyScene, forbid: [/ceremonial mask/i, /stone spheres/i] },
    { name: 'NiviDreams', project: water.project, scene: water.storybookScene, forbid: [/ceremonial mask/i, /hydraulic/i, /35mm prime cinema lens/i] },
    { name: 'JungleRetreat', project: arch.project, scene: arch.sceneNone, forbid: [/ceremonial mask/i, /preserve the established mask/i] },
    { name: 'Wildlife', project: wild.project, scene: wild.snowLeopardScene, forbid: [/Teleobjetivo/i, /muy reducida/i, /No waist,\s*no arms/i] },
    { name: 'ProductViz', project: prod.project, scene: prod.bottleScene, forbid: [/ceremonial mask/i, /head\/hood/i] },
    { name: 'AbstractArt', project: abs.project, scene: abs.abstractScene, forbid: [/ceremonial mask/i, /upper shoulders/i] },
  ];

  for (const c of cases) {
    const img = runAdaptivePromptEngine(c.project, c.scene);
    assert.equal(img.diagnostics.engineVersion, '1.3.2');
    const anim = buildContextualAnimationPrompt(c.project, c.scene);
    assert.equal(anim.validationReport.engineVersion, '1.3.2');
    for (const rx of c.forbid) {
      assert.doesNotMatch(img.optimizedPrompt, rx, `${c.name} image leaked ${rx}`);
      assert.doesNotMatch(anim.prompt, rx, `${c.name} animation leaked ${rx}`);
    }
  }
});

// ============================================================================
// J. BACKWARD COMPATIBILITY & BACKUP TESTS
// ============================================================================

test('J1. Legacy backups sanitize cleanly while new APE 1.3.0 fields round-trip intact without mutating approved prompts or character_identity roles', () => {
  const { project, robotMediumShot } = buildRustAndSoulRobotFixture();
  const mp = createDefaultMotionPriorityConfig();
  mp.enabled = true;
  mp.camera = 'controlled';
  mp.cameraLocked = true;

  const modernProject: Project = {
    ...project,
    scenes: [
      {
        ...robotMediumShot,
        status: 'approved',
        generatedPrompt: 'APPROVED IMMUTABLE PROMPT V1',
        subjectClassification: {
          mode: 'manual',
          primaryCategory: 'humanoid_robot',
          customLabel: 'Sanitation Unit',
        },
        animation: {
          ...robotMediumShot.animation,
          motionPriority: mp,
        },
      },
    ],
  };

  const sanitized = sanitizeImportedProjectReferenceControls(modernProject);
  const s = sanitized.scenes[0];
  assert.equal(s.generatedPrompt, 'APPROVED IMMUTABLE PROMPT V1');
  assert.equal(s.subjectClassification?.mode, 'manual');
  assert.equal(s.subjectClassification?.primaryCategory, 'humanoid_robot');
  assert.equal(s.framingControl?.scaleMode, 'unspecified');
  assert.equal(
    s.framingControl?.lowerCropBoundary,
    'Crop cleanly at the waist / mid-torso; exclude legs and feet'
  );
  assert.equal(s.framingControl?.subjectPosition, 'right_third');
  assert.equal(s.framingControl?.headroom, 'balanced');
  assert.equal(s.framingControl?.negativeSpace, 'balanced');
  assert.equal(s.referenceControls?.[project.references[0].id]?.role, 'character_design_language');
  assert.equal(s.animation.motionPriority?.enabled, true);
  assert.equal(s.animation.motionPriority?.camera, 'controlled');
});

// ============================================================================
// K. SEMANTIC SCOPE & DEDUPLICATION TESTS
// ============================================================================

test('K1. Scope-aware negative deduplication keeps "No organic skin on robotic characters" scoped separately from global/human rules and removes redundant neon/watermark bans', () => {
  const scopedList = deduplicateNegativeClausesScopeAware([
    'No organic skin on robotic characters',
    'No synthetic plastic skin on the human mechanic',
    'No neon lighting',
    'No oversaturated neon colors',
    'No watermarks',
    'No text watermark',
  ]);

  assert.ok(
    scopedList.some((c) => /organic skin on robotic characters/i.test(c)),
    'Robot-scoped organic skin ban must survive intact'
  );
  assert.ok(
    scopedList.some((c) => /synthetic plastic skin on the human mechanic/i.test(c)),
    'Human-scoped plastic skin ban must NOT be merged with robot-scoped ban'
  );
  // Neon duplicates deduplicated to 1
  const neonHits = scopedList.filter((c) => /neon/i.test(c));
  assert.equal(neonHits.length, 1, `Expected 1 deduplicated neon ban, got: ${JSON.stringify(neonHits)}`);
  // Watermark duplicates deduplicated to 1
  const wmHits = scopedList.filter((c) => /watermark/i.test(c));
  assert.equal(wmHits.length, 1, `Expected 1 deduplicated watermark ban, got: ${JSON.stringify(wmHits)}`);
});

test('K2. Animation Additional Continuity Requirements deduplicates near-identical clauses and cleans duplicate punctuation', () => {
  const dedupedPos = deduplicatePositiveDirectives([
    'Preserve established mask design.',
    'Preserve the established mask design.',
    'Maintain original color palette.',
  ]);
  assert.equal(dedupedPos.length, 2, `Expected 2 unique directives, got: ${JSON.stringify(dedupedPos)}`);

  const cleaned = cleanPromptPunctuation(
    'Clean frame.. Avoid flicker,, preserve texture. . No blur; ;'
  );
  assert.doesNotMatch(cleaned, /\.\.|,,|;\s*;/);

  const { project, scene04ApprovedKeyframe } = buildSilentCivilizationFixture();
  const animRes = buildContextualAnimationPrompt(project, scene04ApprovedKeyframe);
  const maskMatches = animRes.prompt.match(/preserve\s+(?:the\s+)?established\s+mask\s+design/gi) ?? [];
  assert.ok(
    maskMatches.length <= 1,
    `Expected at most 1 mask preservation directive in animation prompt, got ${maskMatches.length}`
  );
  assert.doesNotMatch(animRes.prompt, /\.\.|,,/);
});

// ============================================================================
// L. INTERFACE BEHAVIOR & NEUTRAL WORDING STATIC CHECKS
// ============================================================================

test('L1. ProjectsView backup strip fixes narrow-column collapse (no shrink-0 on button group, flex-1 min-w-0 on text, flex-wrap on actions)', () => {
  const projectsViewPath = path.resolve(process.cwd(), 'src/components/ProjectsView.tsx');
  const src = fs.readFileSync(projectsViewPath, 'utf-8');
  const stripStart = src.indexOf('Full Studio Backup & Restore Strip');
  assert.ok(stripStart !== -1, 'Backup strip section must exist in ProjectsView.tsx');
  const stripSnippet = src.slice(stripStart, stripStart + 1800);

  assert.match(stripSnippet, /min-w-0 flex-1/, 'Description wrapper must use min-w-0 flex-1');
  assert.match(stripSnippet, /flex flex-wrap items-center gap-2/, 'Action buttons must wrap cleanly');
  assert.doesNotMatch(
    stripSnippet,
    /flex items-center gap-2 flex-wrap shrink-0/,
    'Old shrink-0 button wrapper that crushed description text must be removed'
  );
});

test('L2. Catalog labels and VisualDnaView use medium-neutral universal wording', () => {
  const photoField = VISUAL_DNA_FIELDS.find((f) => f.key === 'photographicTreatment');
  assert.ok(photoField);
  assert.doesNotMatch(photoField.label, /^Tratamiento fotográfico$/i);

  const charCat = REFERENCE_CATEGORIES.find((c) => c.id === 'characters');
  assert.ok(charCat);
  assert.match(charCat.label, /Personajes|Sujetos/i);
  assert.doesNotMatch(charCat.description, /rostro humano|piel humana/i);

  const visualDnaPath = path.resolve(process.cwd(), 'src/components/VisualDnaView.tsx');
  const visualDnaSrc = fs.readFileSync(visualDnaPath, 'utf-8');
  assert.match(visualDnaSrc, /Tratamiento visual y restricciones/);
});
