import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createDefaultAdaptivePromptConfig,
  createDefaultCinematicEffectsConfig,
  DNA_STYLE_PRESETS,
  resolveAutomaticFramingDefinition,
} from '../src/data/catalogs';
import { createBlankProject, createNewScene } from '../src/data/seedProject';
import {
  buildContextualAnimationPrompt,
  classifyFilmGrainDirective,
  detectArtisticMedium,
  isExplicitCharacterAbsenceValue,
  parseCoordinatedConstraintClauses,
  runAdaptivePromptEngine,
  stripPhotographicFilmGrainOnly,
} from '../src/services/adaptivePromptEngine';
import { sanitizeImportedProjectReferenceControls } from '../src/services/backupService';
import { AdaptivePromptMode, GenerativeModelProfileId, Project } from '../src/types/project';

import {
  buildAbstractArtFixture,
  buildArchitecturalNoPeopleFixture,
  buildCyberpunkAnimeFixture,
  buildFullySaturatedFixture,
  buildMonochromeWithAccentFixture,
  buildProductVizFixture,
  buildSilentCivilizationFixture,
  buildStylized3dFixture,
  buildWatercolorStorybookFixture,
  buildWildlifeFixture,
} from './fixtures/universes';

// ============================================================================
// A. SEMANTIC POLARITY TESTS
// ============================================================================

test('A1. Shared-modifier coordinated negation preserves full meaning: "No deformed hands or faces"', () => {
  const parsed = parseCoordinatedConstraintClauses('No deformed hands or faces.');
  assert.equal(parsed.length, 1, `Expected single intact clause, got: ${JSON.stringify(parsed)}`);
  assert.equal(parsed[0].polarity, 'negative');
  assert.match(parsed[0].text, /No deformed hands or faces/i);
  assert.doesNotMatch(parsed[0].text, /^No faces$/i);
});

test('A2. Shared-modifier coordinated negation preserves compound nouns: "No unintended anatomical or architectural artifacts"', () => {
  const parsed = parseCoordinatedConstraintClauses(
    'No unintended anatomical or architectural artifacts.'
  );
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].polarity, 'negative');
  assert.match(parsed[0].text, /No unintended anatomical or architectural artifacts/i);
});

test('A3. Mixed negative + positive list never inverts positive clause: "Strictly no people, no camera drift, seamless environmental loop, no film grain."', () => {
  const parsed = parseCoordinatedConstraintClauses(
    'Strictly no people, no camera drift, seamless environmental loop, no film grain.'
  );

  const byLower = parsed.map((c) => ({ polarity: c.polarity, text: c.text.toLowerCase() }));

  const peopleClause = byLower.find((c) => c.text.includes('people'));
  assert.ok(peopleClause, 'Expected people clause');
  assert.equal(peopleClause.polarity, 'negative', 'Strictly no people must have negative polarity');

  const driftClause = byLower.find((c) => c.text.includes('camera drift'));
  assert.ok(driftClause, 'Expected camera drift clause');
  assert.equal(driftClause.polarity, 'negative');

  const loopClause = byLower.find((c) => c.text.includes('seamless environmental loop'));
  assert.ok(loopClause, 'Expected seamless environmental loop clause');
  assert.equal(
    loopClause.polarity,
    'positive',
    'seamless environmental loop must retain positive polarity and never be inverted'
  );
  assert.doesNotMatch(loopClause.text, /^no\s+seamless/i);

  const grainClause = byLower.find((c) => c.text.includes('film grain'));
  assert.ok(grainClause, 'Expected film grain clause');
  assert.equal(grainClause.polarity, 'negative');
});

test('A4. Negative list with trailing positive preservation directive preserves all polarities', () => {
  const parsed = parseCoordinatedConstraintClauses(
    'No saturated colors, neon lighting, glowing eyes, preserve the established mask design.'
  );

  const negTexts = parsed.filter((c) => c.polarity === 'negative').map((c) => c.text.toLowerCase());
  const posTexts = parsed.filter((c) => c.polarity === 'positive').map((c) => c.text.toLowerCase());

  assert.ok(negTexts.some((t) => t.includes('saturated colors')), 'saturated colors must be negative');
  assert.ok(negTexts.some((t) => t.includes('neon lighting')), 'neon lighting must be negative');
  assert.ok(negTexts.some((t) => t.includes('glowing eyes')), 'glowing eyes must be negative');
  assert.ok(
    posTexts.some((t) => t.includes('preserve the established mask design')),
    'preserve the established mask design must remain positive'
  );
});

test('A5. Intensity-limitation negation ("Avoid excessive film grain") is preserved with intensity_limitation scope', () => {
  const parsed = parseCoordinatedConstraintClauses('Avoid excessive film grain.');
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].polarity, 'negative');
  assert.equal(parsed[0].scope, 'intensity_limitation');
  assert.equal(classifyFilmGrainDirective('Avoid excessive film grain').kind, 'intensity_limitation');
  assert.equal(
    classifyFilmGrainDirective('Zero artificial noise or heavy film grain').kind,
    'intensity_limitation'
  );
  assert.equal(classifyFilmGrainDirective('No film grain').kind, 'complete_prohibition');
});

test('A6. Ambiguous contrast phrase ("No glare, soft reflection") preserves "soft reflection" as positive', () => {
  const parsed = parseCoordinatedConstraintClauses('No glare, soft reflection.');
  const glare = parsed.find((c) => /glare/i.test(c.text));
  const softRefl = parsed.find((c) => /soft reflection/i.test(c.text));

  assert.ok(glare && glare.polarity === 'negative', 'No glare must be negative');
  assert.ok(softRefl && softRefl.polarity === 'positive', 'soft reflection must stay positive');
  assert.doesNotMatch(softRefl.text, /^no\s+soft reflection/i);
});

test('A7. Multiple negation operators (No, Never, Avoid, Without, Zero, Strictly no) all yield negative polarity', () => {
  const inputs = [
    'No lens distortion.',
    'Never crop the subject.',
    'Avoid heavy shadows.',
    'Without motion blur.',
    'Zero artificial noise or heavy film grain.',
    'Strictly no pedestrians.',
  ];
  for (const input of inputs) {
    const parsed = parseCoordinatedConstraintClauses(input);
    assert.equal(parsed.length, 1, `Expected 1 clause for "${input}"`);
    assert.equal(parsed[0].polarity, 'negative', `Expected negative polarity for "${input}"`);
  }
});

test('A8. End-to-end compression & assembly preserves polarity in Cyberpunk Anime prompt', () => {
  const { project, rainyAlleyScene } = buildCyberpunkAnimeFixture();
  const result = runAdaptivePromptEngine(project, rainyAlleyScene, {
    ...createDefaultAdaptivePromptConfig(),
    promptMode: 'compact',
    modelProfile: 'google_flow_nano_banana',
  });

  assert.match(result.optimizedPrompt, /No deformed hands or faces/i);
  assert.doesNotMatch(result.optimizedPrompt, /No deformed hands,\s*No faces/i);
  assert.match(result.optimizedPrompt, /Zero artificial noise or heavy film grain/i);
});

// ============================================================================
// B. COLOR NEUTRALITY TESTS
// ============================================================================

test('B1. Desaturated base + vivid neon accents produces ZERO false color conflict warnings', () => {
  const { project, rainyAlleyScene } = buildCyberpunkAnimeFixture();
  const result = runAdaptivePromptEngine(project, rainyAlleyScene, {
    ...createDefaultAdaptivePromptConfig(),
    promptMode: 'compact',
    modelProfile: 'google_flow_nano_banana',
  });

  const colorConflicts = result.diagnostics.detectedConflicts.filter(
    (c) => c.id === 'conflict_color_palette_locked' || c.domain === 'color_palette'
  );
  assert.equal(
    colorConflicts.length,
    0,
    `Expected zero false color conflicts for cyberpunk neon anime, got: ${JSON.stringify(colorConflicts)}`
  );
  assert.doesNotMatch(result.optimizedPrompt, /no neon or electric hues/i);
});

test('B2. Monochrome black-and-white with single vivid crimson accent produces ZERO false color conflict', () => {
  const { project, noirScene } = buildMonochromeWithAccentFixture();
  const result = runAdaptivePromptEngine(project, noirScene, {
    ...createDefaultAdaptivePromptConfig(),
    promptMode: 'balanced',
    modelProfile: 'google_flow_nano_banana',
  });

  const colorConflicts = result.diagnostics.detectedConflicts.filter(
    (c) => c.id === 'conflict_color_palette_locked'
  );
  assert.equal(colorConflicts.length, 0);
  assert.match(result.optimizedPrompt, /crimson/i);
});

test('B3. Explicit locked neon prohibition in Visual DNA DOES trigger color conflict when scene requests neon', () => {
  const { project, scene04CloseUp } = buildSilentCivilizationFixture();
  const neonContradictionScene = {
    ...scene04CloseUp,
    lighting: 'Bright vivid neon cyberpunk pink and cyan lights.',
  };
  const lockedProject: Project = {
    ...project,
    lockedDna: {
      ...project.lockedDna,
      colorPalette: true,
      colorGrading: true,
    },
  };

  const result = runAdaptivePromptEngine(lockedProject, neonContradictionScene, {
    ...createDefaultAdaptivePromptConfig(),
    promptMode: 'compact',
    modelProfile: 'google_flow_nano_banana',
  });

  const colorConflicts = result.diagnostics.detectedConflicts.filter(
    (c) => c.id === 'conflict_color_palette_locked'
  );
  assert.ok(
    colorConflicts.length > 0,
    'Expected locked color conflict warning when DNA explicitly bans neon/saturated colors'
  );
});

test('B4. Fully saturated pop-art style is never dampened or given muted/no-neon overrides', () => {
  const { project, saturatedScene } = buildFullySaturatedFixture();
  const result = runAdaptivePromptEngine(project, saturatedScene, {
    ...createDefaultAdaptivePromptConfig(),
    promptMode: 'compact',
    modelProfile: 'universal',
  });

  assert.doesNotMatch(result.optimizedPrompt, /no neon or electric hues/i);
  assert.doesNotMatch(result.optimizedPrompt, /muted ochre/i);
  assert.match(result.optimizedPrompt, /saturated|vibrant|magenta|turquoise/i);
});

test('B5. Scene-level color override resolves when user chooses prefer_scene', () => {
  const { project, scene04CloseUp } = buildSilentCivilizationFixture();
  const overrideScene = {
    ...scene04CloseUp,
    lighting: 'Vivid neon magenta dream glow.',
  };
  const lockedProject: Project = {
    ...project,
    lockedDna: { ...project.lockedDna, colorPalette: true },
  };
  const result = runAdaptivePromptEngine(lockedProject, overrideScene, {
    ...createDefaultAdaptivePromptConfig(),
    promptMode: 'compact',
    modelProfile: 'google_flow_nano_banana',
    conflictResolutions: {
      conflict_color_palette_locked: 'prefer_scene',
    },
  });
  const conflict = result.diagnostics.detectedConflicts.find(
    (c) => c.id === 'conflict_color_palette_locked'
  );
  assert.ok(conflict);
  assert.equal(conflict.selectedChoice, 'prefer_scene');
});

// ============================================================================
// C. ARTISTIC NEUTRALITY TESTS
// ============================================================================

test('C1. Adobe Firefly & Midjourney profiles never inject forced photographic/cinematic wording into anime, watercolor, stylized 3D, or abstract art', () => {
  const nonPhotoFixtures = [
    {
      label: 'Cyberpunk Anime',
      ...(() => {
        const f = buildCyberpunkAnimeFixture();
        return { project: f.project, scene: f.rainyAlleyScene };
      })(),
    },
    {
      label: 'Watercolor Storybook',
      ...(() => {
        const f = buildWatercolorStorybookFixture();
        return { project: f.project, scene: f.storybookScene };
      })(),
    },
    {
      label: 'Stylized 3D',
      ...(() => {
        const f = buildStylized3dFixture();
        return { project: f.project, scene: f.stylizedScene };
      })(),
    },
    {
      label: 'Abstract Art',
      ...(() => {
        const f = buildAbstractArtFixture();
        return { project: f.project, scene: f.abstractScene };
      })(),
    },
  ];

  const profiles: GenerativeModelProfileId[] = [
    'adobe_firefly',
    'midjourney',
    'google_flow_nano_banana',
    'universal',
  ];

  for (const fx of nonPhotoFixtures) {
    const medium = detectArtisticMedium(fx.project, fx.scene);
    assert.equal(
      medium.isNonPhotographic,
      true,
      `${fx.label} must be detected as non-photographic`
    );

    for (const modelProfile of profiles) {
      const res = runAdaptivePromptEngine(fx.project, fx.scene, {
        ...createDefaultAdaptivePromptConfig(),
        promptMode: 'compact',
        modelProfile,
      });

      assert.doesNotMatch(
        res.optimizedPrompt,
        /Editorial photographic frame/i,
        `${fx.label} (${modelProfile}) must not inject Editorial photographic frame`
      );
      assert.doesNotMatch(
        res.optimizedPrompt,
        /Editorial cinematic frame/i,
        `${fx.label} (${modelProfile}) must not inject Editorial cinematic frame`
      );
      assert.doesNotMatch(
        res.optimizedPrompt,
        /\bcinematic composition\b/i,
        `${fx.label} (${modelProfile}) must not inject forced cinematic composition`
      );
    }
  }
});

test('C2. Product visualization & Wildlife photography remain clean without forced editorial cinema clichés or mask terminology', () => {
  const { project: prodProj, bottleScene } = buildProductVizFixture();
  const prodRes = runAdaptivePromptEngine(prodProj, bottleScene, {
    ...createDefaultAdaptivePromptConfig(),
    promptMode: 'compact',
    modelProfile: 'adobe_firefly',
  });
  assert.doesNotMatch(prodRes.optimizedPrompt, /Editorial cinematic frame/i);
  assert.doesNotMatch(prodRes.optimizedPrompt, /\bmask\b/i);
  assert.doesNotMatch(prodRes.optimizedPrompt, /\bhead\/hood\b/i);

  const { project: wildProj, snowLeopardScene } = buildWildlifeFixture();
  const wildRes = runAdaptivePromptEngine(wildProj, snowLeopardScene, {
    ...createDefaultAdaptivePromptConfig(),
    promptMode: 'compact',
    modelProfile: 'midjourney',
  });
  assert.doesNotMatch(wildRes.optimizedPrompt, /\bmask\b/i);
  assert.doesNotMatch(wildRes.optimizedPrompt, /\bhead\/hood\b/i);
  assert.doesNotMatch(wildRes.optimizedPrompt, /No waist,\s*no arms/i);
  assert.doesNotMatch(wildRes.optimizedPrompt, /portrait lens/i);
});

test('C3. Blank project preset and createNewScene start visually neutral', () => {
  const blankPreset = DNA_STYLE_PRESETS.find((p) => p.id === 'blank_custom');
  assert.ok(blankPreset);
  assert.equal(blankPreset.dna.colorPalette.length, 0);
  assert.doesNotMatch(blankPreset.dna.visualRestrictions, /ne[oó]n|futurist|saturad/i);

  const blankProj = createBlankProject('Fresh Neutral World');
  const freshScene = createNewScene(1);
  assert.equal(blankProj.visualDna.colorPalette.length, 0);
  assert.equal(freshScene.composition, '');
  assert.equal(freshScene.animation.cameraNotes, '');
  assert.equal(freshScene.animation.motionRestrictions, '');
  assert.doesNotMatch(freshScene.negativeInstructions, /deformed hands/i);
});

// ============================================================================
// D. CHARACTER-FREE SCENES TESTS
// ============================================================================

test('D1. Explicit character absence values ("None", "Ninguno", "Sin personajes", "No people") are recognized while empty "" is distinct', () => {
  assert.equal(isExplicitCharacterAbsenceValue('None'), true);
  assert.equal(isExplicitCharacterAbsenceValue('Ninguno'), true);
  assert.equal(isExplicitCharacterAbsenceValue('Sin personajes'), true);
  assert.equal(isExplicitCharacterAbsenceValue('No people'), true);
  assert.equal(isExplicitCharacterAbsenceValue(''), false);
  assert.equal(isExplicitCharacterAbsenceValue('Kira, young woman'), false);
});

test('D2. Architectural scene with charactersInvolved="None" never emits literal "None." as Subject Identity and keeps "Seamless environmental loop" positive', () => {
  const { project, sceneNone, sceneNinguno, sceneEmpty } =
    buildArchitecturalNoPeopleFixture();

  for (const [label, scene] of [
    ['None', sceneNone],
    ['Ninguno', sceneNinguno],
  ] as const) {
    const imgRes = runAdaptivePromptEngine(project, scene, {
      ...createDefaultAdaptivePromptConfig(),
      promptMode: 'compact',
      modelProfile: 'google_flow_nano_banana',
    });

    assert.doesNotMatch(
      imgRes.optimizedPrompt,
      /Subject Identity[^:\n]*:\s*(None|Ninguno)\b/i,
      `Image prompt (${label}) must never emit literal ${label} as Subject Identity`
    );
    assert.doesNotMatch(
      imgRes.optimizedPrompt,
      /No seamless environmental loop/i,
      `Image prompt (${label}) must never invert seamless environmental loop`
    );
    assert.match(
      imgRes.optimizedPrompt,
      /seamless environmental loop/i,
      `Image prompt (${label}) must preserve seamless environmental loop`
    );
    assert.match(
      imgRes.optimizedPrompt,
      /Strictly no people|No people/i,
      `Image prompt (${label}) must preserve negative people restriction`
    );

    const animRes = buildContextualAnimationPrompt(project, scene);
    assert.doesNotMatch(
      animRes.prompt,
      /No seamless environmental loop/i,
      `Animation prompt (${label}) must never invert seamless environmental loop`
    );
    assert.match(
      animRes.prompt,
      /seamless environmental loop/i,
      `Animation prompt (${label}) must keep seamless environmental loop positive`
    );
    assert.doesNotMatch(
      animRes.prompt,
      /Subject:\s*(None|Ninguno)\b/i,
      `Animation prompt (${label}) must not emit literal ${label} as subject`
    );
  }

  // Empty charactersInvolved without explicit people prohibition should NOT auto-inject "Strictly no people"
  const emptySceneProject = createBlankProject('Empty Field Architectural Test');
  emptySceneProject.visualDna.artisticStyle = 'Architectural photography';
  emptySceneProject.visualDna.architecturalLanguage = 'Glass and timber atrium';
  const emptyRes = runAdaptivePromptEngine(emptySceneProject, sceneEmpty, {
    ...createDefaultAdaptivePromptConfig(),
    promptMode: 'compact',
    modelProfile: 'universal',
  });
  assert.doesNotMatch(emptyRes.optimizedPrompt, /Subject Identity[^:\n]*:\s*None\b/i);
  assert.doesNotMatch(emptyRes.optimizedPrompt, /Strictly no people/i);
});

// ============================================================================
// E. CINEMATIC EFFECTS TESTS
// ============================================================================

test('E1. Film Grain enabled vs disabled respects scene-level override and never mutates Visual DNA', () => {
  const { project, scene04ApprovedKeyframe } = buildSilentCivilizationFixture();
  const originalDnaGrain = project.visualDna.filmGrain;

  // Case 1: Film Grain effect disabled + scene explicitly forbids film grain
  const noGrainScene = {
    ...scene04ApprovedKeyframe,
    negativeInstructions: `${scene04ApprovedKeyframe.negativeInstructions}, no film grain`,
    animation: {
      ...scene04ApprovedKeyframe.animation,
      motionRestrictions: `${scene04ApprovedKeyframe.animation.motionRestrictions}, no film grain`,
      cinematicEffects: createDefaultCinematicEffectsConfig(),
    },
  };
  const resOff = buildContextualAnimationPrompt(project, noGrainScene);
  assert.equal(project.visualDna.filmGrain, originalDnaGrain, 'Stored Visual DNA must remain unchanged');
  assert.equal(resOff.validationReport.activeCinematicEffects.length, 0);

  // Case 2: Film Grain effect explicitly enabled overrides generic grain prohibition
  const fxOn = createDefaultCinematicEffectsConfig();
  fxOn.filmGrain = { enabled: true, intensity: 'subtle', timingMode: 'entire_shot' };
  const grainOnScene = {
    ...noGrainScene,
    animation: {
      ...noGrainScene.animation,
      cinematicEffects: fxOn,
    },
  };
  const resOn = buildContextualAnimationPrompt(project, grainOnScene);
  assert.equal(resOn.validationReport.activeCinematicEffects.length, 1);
  assert.equal(resOn.validationReport.activeCinematicEffects[0].id, 'filmGrain');
  assert.match(resOn.prompt, /OPTIONAL CINEMATIC EFFECTS/i);
  assert.match(resOn.prompt, /film grain/i);
});

test('E2. Heavy/excessive grain limitation ("Avoid excessive film grain" / "Zero artificial noise or heavy film grain") does NOT trigger false complete-prohibition suppression', () => {
  const { project, snowLeopardScene } = buildWildlifeFixture();
  const res = runAdaptivePromptEngine(project, snowLeopardScene, {
    ...createDefaultAdaptivePromptConfig(),
    promptMode: 'compact',
    modelProfile: 'google_flow_nano_banana',
  });
  const grainConflict = res.diagnostics.detectedConflicts.find(
    (c) => c.id === 'conflict_scene_no_grain_vs_dna_grain'
  );
  assert.equal(
    grainConflict,
    undefined,
    'Avoid excessive film grain must not be treated as complete grain prohibition'
  );
});

test('E3. Disabled Film Dust & Film Scratches preserve physical environmental dust and weathered materials', () => {
  const { project, sceneEwsRear } = buildSilentCivilizationFixture();
  const animRes = buildContextualAnimationPrompt(project, sceneEwsRear);
  assert.match(animRes.prompt, /mineral dust/i, 'Physical environmental dust must be preserved when filmDust effect is off');
  assert.doesNotMatch(animRes.prompt, /OPTIONAL CINEMATIC EFFECTS/i);
});

test('E4. Intentional Film Flicker effect overrides generic preventFlickering safeguard without contradiction', () => {
  const { project, scene04ApprovedKeyframe } = buildSilentCivilizationFixture();
  const fxFlicker = createDefaultCinematicEffectsConfig();
  fxFlicker.filmFlicker = {
    enabled: true,
    intensity: 'subtle',
    timingMode: 'custom_range',
    startSeconds: 1,
    endSeconds: 3,
  };
  const flickerScene = {
    ...scene04ApprovedKeyframe,
    animation: {
      ...scene04ApprovedKeyframe.animation,
      preventFlickering: true,
      cinematicEffects: fxFlicker,
    },
  };
  const res = buildContextualAnimationPrompt(project, flickerScene);
  assert.ok(
    res.validationReport.autoResolvedConflicts.some(
      (c) => c.id === 'anim_res_flicker_vs_stability'
    ),
    'Intentional filmFlicker vs preventFlickering must be cleanly auto-resolved'
  );
  assert.match(res.prompt, /1s–3s|1s to 3s/i);
});

test('E5. Watercolor paper tooth and cel-animation halation are preserved when photographic film grain is prohibited', () => {
  const stripped = stripPhotographicFilmGrainOnly(
    'Natural cold-pressed watercolor paper tooth and delicate cel-animation halation; subtle 35mm film grain'
  );
  assert.equal(stripped.strippedAny, true);
  assert.match(stripped.cleaned, /watercolor paper tooth/i);
  assert.match(stripped.cleaned, /cel-animation halation/i);
  assert.doesNotMatch(stripped.cleaned, /35mm film grain/i);

  const { project, storybookScene } = buildWatercolorStorybookFixture();
  const imgRes = runAdaptivePromptEngine(project, storybookScene, {
    ...createDefaultAdaptivePromptConfig(),
    promptMode: 'compact',
    modelProfile: 'google_flow_nano_banana',
  });
  assert.match(imgRes.optimizedPrompt, /watercolor paper tooth/i);

  const animRes = buildContextualAnimationPrompt(project, storybookScene);
  assert.match(animRes.prompt, /watercolor paper tooth/i);
});

// ============================================================================
// F. ENVIRONMENTAL PRESERVATION TESTS
// ============================================================================

test('F1. Medium Shot in urban architecture (Rainy Neon Alley) preserves rain, steam/haze, neon lighting, accent swatches, and architectural ref in Compact Mode', () => {
  const { project, rainyAlleyScene } = buildCyberpunkAnimeFixture();
  const res = runAdaptivePromptEngine(project, rainyAlleyScene, {
    ...createDefaultAdaptivePromptConfig(),
    promptMode: 'compact',
    modelProfile: 'google_flow_nano_banana',
  });

  // Visibility & Selective DNA checks
  assert.equal(res.diagnostics.visibilityProfile.architectureVisible, true);
  assert.equal(res.diagnostics.visibilityProfile.atmosphereVisible, true);

  const atmIncluded = res.diagnostics.includedDnaCategories.some(
    (d) => d.key === 'atmosphericDensity'
  );
  assert.equal(
    atmIncluded,
    true,
    'atmosphericDensity must be included in Compact Mode for Rainy Neon Alley'
  );

  // Prompt content checks
  assert.match(res.optimizedPrompt, /rain/i, 'Rain must be preserved');
  assert.match(res.optimizedPrompt, /cyan|magenta/i, 'Neon accent lighting/colors must be preserved');
  assert.match(res.optimizedPrompt, /Electric Cyan Neon/i, 'Electric Cyan Neon swatch must not be dropped');
  assert.match(res.optimizedPrompt, /Magenta Hologram/i, 'Magenta Hologram swatch must not be dropped');
  assert.match(res.optimizedPrompt, /Neo-Kowloon Wet Alleyway/i, 'Architectural reference must be preserved');
});

// ============================================================================
// G. EXISTING PROJECT COMPATIBILITY TESTS
// ============================================================================

test('G1. The Silent Civilization Scene 04 preserves mask design, negates neon/glowing eyes, and avoids residual duplicates', () => {
  const { project, scene04CloseUp } = buildSilentCivilizationFixture();
  const res = runAdaptivePromptEngine(project, scene04CloseUp, {
    ...createDefaultAdaptivePromptConfig(),
    promptMode: 'compact',
    modelProfile: 'google_flow_nano_banana',
  });

  assert.equal(res.diagnostics.engineVersion, '1.3.2');
  assert.match(res.optimizedPrompt, /weathered ivory ceremonial mask/i);
  assert.match(res.optimizedPrompt, /preserve the established mask design/i);
  assert.match(res.optimizedPrompt, /No neon lighting/i);
  assert.match(res.optimizedPrompt, /No glowing eyes/i);
  assert.doesNotMatch(
    res.optimizedPrompt,
    /No saturated colors,\s*Neon lighting,\s*Glowing eyes/i
  );
});

test('G2. Approved Keyframe Priority suppresses theoretical % scale in animation and never overwrites approved image prompt', () => {
  const { project, scene04ApprovedKeyframe } = buildSilentCivilizationFixture();
  const savedApprovedPrompt = scene04ApprovedKeyframe.generatedPrompt;

  const animRes = buildContextualAnimationPrompt(project, scene04ApprovedKeyframe);
  assert.equal(animRes.validationReport.engineVersion, '1.3.2');
  assert.equal(animRes.validationReport.sourceKeyframePriorityActive, true);
  assert.doesNotMatch(animRes.prompt, /72%/);
  assert.match(animRes.prompt, /approved source keyframe/i);
  assert.equal(
    scene04ApprovedKeyframe.generatedPrompt,
    savedApprovedPrompt,
    'Approved scene prompt must never be mutated'
  );
});

test('G3. Legacy JSON backup project without APE 1.2.2/1.2.3 optional fields sanitizes cleanly and runs in APE 1.2.3', () => {
  const base = createBlankProject('Legacy Backup Universe');
  const legacyScene = createNewScene(1);
  // Simulate pre-1.2.2 backup missing framingControl, adaptivePrompt, referenceControls, and cinematicEffects
  const legacyProject: Project = {
    ...base,
    scenes: [
      {
        ...legacyScene,
        framingControl: undefined,
        adaptivePrompt: undefined,
        referenceControls: undefined,
        animation: {
          ...legacyScene.animation,
          cinematicEffects: undefined,
        },
      },
    ],
  };

  const sanitized = sanitizeImportedProjectReferenceControls(legacyProject);
  assert.equal(sanitized.scenes.length, 1);

  const framing = resolveAutomaticFramingDefinition(sanitized.scenes[0], sanitized);
  assert.ok(framing.shotCode);

  const imgRes = runAdaptivePromptEngine(sanitized, sanitized.scenes[0]);
  assert.equal(imgRes.diagnostics.engineVersion, '1.3.2');
  assert.ok(imgRes.optimizedPrompt.length > 0);

  const animRes = buildContextualAnimationPrompt(sanitized, sanitized.scenes[0]);
  assert.equal(animRes.validationReport.engineVersion, '1.3.2');
  assert.ok(animRes.prompt.length > 0);
});

// ============================================================================
// H. CROSS-UNIVERSE ISOLATION TESTS
// ============================================================================

test('H1. Sequential execution across all universes in Compact, Balanced, Full DNA, and Animation yields zero cross-universe leakage', () => {
  const silent = buildSilentCivilizationFixture();
  const cyber = buildCyberpunkAnimeFixture();
  const water = buildWatercolorStorybookFixture();
  const arch = buildArchitecturalNoPeopleFixture();
  const wild = buildWildlifeFixture();
  const prod = buildProductVizFixture();
  const abs = buildAbstractArtFixture();
  const s3d = buildStylized3dFixture();
  const noir = buildMonochromeWithAccentFixture();
  const sat = buildFullySaturatedFixture();

  const runs = [
    { name: 'SilentCiv', project: silent.project, scene: silent.scene04CloseUp, expectNo: [] as RegExp[] },
    {
      name: 'Cyberpunk',
      project: cyber.project,
      scene: cyber.rainyAlleyScene,
      expectNo: [/\bceremonial mask\b/i, /\bsandstone\b/i, /\bdesert\b/i, /Editorial photographic/i],
    },
    {
      name: 'Watercolor',
      project: water.project,
      scene: water.storybookScene,
      expectNo: [/\bmask\b/i, /\bsandstone\b/i, /\bneon\b/i, /Editorial photographic/i, /\bhead\/hood\b/i],
    },
    {
      name: 'Architecture',
      project: arch.project,
      scene: arch.sceneNone,
      expectNo: [/\bmask\b/i, /\bneon\b/i, /Subject Identity[^:\n]*:\s*None\b/i, /No seamless environmental loop/i],
    },
    {
      name: 'Wildlife',
      project: wild.project,
      scene: wild.snowLeopardScene,
      expectNo: [/\bmask\b/i, /\bhead\/hood\b/i, /\bsandstone\b/i, /No waist,\s*no arms/i],
    },
    {
      name: 'ProductViz',
      project: prod.project,
      scene: prod.bottleScene,
      expectNo: [/\bmask\b/i, /\bdesert\b/i, /Editorial cinematic/i, /No soft reflection/i],
    },
    {
      name: 'AbstractArt',
      project: abs.project,
      scene: abs.abstractScene,
      expectNo: [/\bmask\b/i, /\bdesert\b/i, /Editorial photographic/i, /Subject Identity[^:\n]*:\s*None\b/i],
    },
    {
      name: 'Stylized3D',
      project: s3d.project,
      scene: s3d.stylizedScene,
      expectNo: [/\bmask\b/i, /\bdesert\b/i, /Editorial photographic/i, /\bcinematic composition\b/i],
    },
    {
      name: 'NoirAccent',
      project: noir.project,
      scene: noir.noirScene,
      expectNo: [/\bmask\b/i, /\bdesert\b/i, /\bsandstone\b/i],
    },
    {
      name: 'SaturatedPop',
      project: sat.project,
      scene: sat.saturatedScene,
      expectNo: [/\bmask\b/i, /\bdesert\b/i, /no neon or electric hues/i, /\bmuted ochre\b/i],
    },
  ];

  const modes: AdaptivePromptMode[] = ['compact', 'balanced', 'full_dna'];

  for (const run of runs) {
    for (const promptMode of modes) {
      const imgRes = runAdaptivePromptEngine(run.project, run.scene, {
        ...createDefaultAdaptivePromptConfig(),
        promptMode,
        modelProfile: run.scene.adaptivePrompt?.modelProfile ?? 'universal',
      });
      assert.equal(imgRes.diagnostics.engineVersion, '1.3.2');
      for (const forbidden of run.expectNo) {
        assert.doesNotMatch(
          imgRes.optimizedPrompt,
          forbidden,
          `Leakage detected in ${run.name} (${promptMode}): matched ${forbidden}`
        );
      }
    }

    const animRes = buildContextualAnimationPrompt(run.project, run.scene);
    assert.equal(animRes.validationReport.engineVersion, '1.3.2');
    for (const forbidden of run.expectNo) {
      assert.doesNotMatch(
        animRes.prompt,
        forbidden,
        `Leakage detected in ${run.name} (animation): matched ${forbidden}`
      );
    }
  }
});
