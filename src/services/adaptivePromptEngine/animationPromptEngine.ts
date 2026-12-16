import { getAmbianceTemplateSlot } from '../../data/ambianceTemplate';
import {
  ANIMATION_INTENSITY_OPTIONS,
  CAMERA_MOVEMENT_OPTIONS,
  CINEMATIC_EFFECT_INTENSITY_OPTIONS,
  CINEMATIC_EFFECT_OPTIONS,
  resolveAutomaticFramingDefinition,
  resolveSceneCinematicEffects,
} from '../../data/catalogs';
import {
  getTechVehicleTemplateSlot,
  resolveTechVehicleSonyProductName,
} from '../../data/techVehicleTemplate';
import { CinematicEffectId, Project, Scene } from '../../types/project';
import { normalizeToEnglish } from './languageNormalizer';
import {
  buildMotionPriorityPromptLines,
  resolveMotionPrioritySpec,
} from './motionPriorityLock';
import { analyzeSubjectIntelligence } from './subjectIntelligence';
import {
  ActiveCinematicEffectReportItem,
  AnimationPromptResult,
  PromptValidationReport,
} from './types';

function clean(value?: string | null): string {
  return (value ?? '').replace(/\s+/g, ' ').trim();
}

function stripPeriod(s: string): string {
  return s.replace(/[.!?\s]+$/, '').trim();
}

function resolveOrderedRefs(project: Project, scene: Scene) {
  const byId = new Map(project.references.map((r) => [r.id, r]));
  const ids = scene.selectedReferenceIds ?? [];
  return ids.map((id) => byId.get(id)).filter((r): r is NonNullable<typeof r> => Boolean(r));
}

function buildActiveEffects(scene: Scene): {
  items: ActiveCinematicEffectReportItem[];
  promptDirectives: string[];
} {
  const resolved = resolveSceneCinematicEffects(scene);
  const items: ActiveCinematicEffectReportItem[] = [];
  const promptDirectives: string[] = [];

  for (const meta of CINEMATIC_EFFECT_OPTIONS) {
    const id: CinematicEffectId = meta.id;
    const cfg = resolved[id];
    if (!cfg?.enabled) continue;
    const intensityMeta =
      CINEMATIC_EFFECT_INTENSITY_OPTIONS.find((o) => o.id === cfg.intensity) ??
      CINEMATIC_EFFECT_INTENSITY_OPTIONS[0];
    const timingLabelEs =
      cfg.timingMode === 'entire_shot'
        ? 'Todo el clip'
        : cfg.timingMode === 'beginning'
          ? 'Inicio del clip'
          : cfg.timingMode === 'end'
            ? 'Final del clip'
            : `${cfg.startSeconds ?? 0}s – ${cfg.endSeconds ?? scene.durationSeconds}s`;
    const timingValid =
      cfg.timingMode !== 'custom_range' ||
      ((cfg.startSeconds ?? 0) >= 0 &&
        (cfg.endSeconds ?? scene.durationSeconds) > (cfg.startSeconds ?? 0));

    items.push({
      id,
      labelEs: meta.labelEs,
      intensityLabelEs: intensityMeta.labelEs,
      timingLabelEs,
      timingValid,
      timingErrorEs: timingValid ? undefined : 'Rango temporal inválido',
    });

    const timingEn =
      cfg.timingMode === 'entire_shot'
        ? 'throughout the full clip'
        : cfg.timingMode === 'beginning'
          ? 'at the beginning of the clip'
          : cfg.timingMode === 'end'
            ? 'toward the end of the clip'
            : `from ${cfg.startSeconds ?? 0}s to ${cfg.endSeconds ?? scene.durationSeconds}s`;

    promptDirectives.push(`${intensityMeta.englishLabel} ${meta.englishName} (${timingEn})`);
  }

  return { items, promptDirectives };
}

export function buildContextualAnimationPrompt(
  project: Project,
  scene: Scene
): AnimationPromptResult {
  const orderedRefs = resolveOrderedRefs(project, scene);
  const subjectProfile = analyzeSubjectIntelligence(project, scene, orderedRefs);
  const approvedVersion = scene.activeVersionId
    ? scene.versions.find((v) => v.id === scene.activeVersionId)
    : undefined;
  const hasApprovedKeyframe = Boolean(approvedVersion?.dataUrl) && scene.status === 'approved';
  const motionPriority = resolveMotionPrioritySpec(
    project,
    scene,
    subjectProfile,
    hasApprovedKeyframe
  );

  const anim = scene.animation;
  const camMeta =
    CAMERA_MOVEMENT_OPTIONS.find((c) => c.id === anim.cameraMovement) ??
    CAMERA_MOVEMENT_OPTIONS[0];
  const intensityMeta =
    ANIMATION_INTENSITY_OPTIONS.find((i) => i.id === anim.intensity) ??
    ANIMATION_INTENSITY_OPTIONS[0];
  const framingSpec = resolveAutomaticFramingDefinition(scene, project);
  const effects = buildActiveEffects(scene);

  const isTechVehicle = project.productionType === 'tech_vehicle';
  const isAmbiance = project.productionType === 'ambiance';

  const lines: string[] = [];

  if (isTechVehicle) {
    const slot = getTechVehicleTemplateSlot(
      scene.number,
      project.vehicleSubtype ?? project.techVehicleSubtype
    );
    const canonicalSonyName = resolveTechVehicleSonyProductName(project.name);
    const cameraNotesEn = normalizeToEnglish(
      anim.cameraNotes || '',
      'Notas de cámara'
    ).normalizedText;
    const isFrontFasciaScene = scene.number === 1 || scene.number === 2 || scene.number === 7;
    const isMacroDetailScene = scene.number === 4 || scene.number === 5 || scene.number === 6;

    lines.push(
      `Animate the exact parked ${canonicalSonyName} concept vehicle from the starting keyframe inside the same clean empty white minimalist industrial hangar (${scene.aspectRatio}, ${anim.durationSeconds || scene.durationSeconds}s, ${framingSpec.shotLabelEn}).`
    );

    const camTrajectory = cameraNotesEn
      ? stripPeriod(cameraNotesEn)
      : slot?.cameraNotesEn
        ? stripPeriod(slot.cameraNotesEn)
        : `${camMeta.english} at a slow, continuous, stabilized cinema gimbal pace`;

    lines.push(
      `Camera motion (strictly continuous single take): ${camTrajectory}. Smooth constant-velocity camera trajectory from frame 1 to the final frame with zero sudden speed ramps, zero stutter, zero jump cuts, and zero whip-pans.`
    );

    lines.push(
      `Stationary vehicle physics lock: the vehicle remains 100% parked, completely immobilized, and grounded on the hangar floor in the exact same position and orientation throughout the entire shot. Zero wheel rotation, zero steering turn, zero suspension bounce, zero chassis wobble, zero morphing, and zero self-propelled movement — ONLY the physical camera moves smoothly around the static parked prototype.`
    );

    if (isFrontFasciaScene) {
      lines.push(
        `Front fascia & ${canonicalSonyName} badge fidelity lock: keep the clean white rectangular horizontal LED headlight bar unblemished (strictly no text inside the glowing lens) and keep the crisp recessed "${canonicalSonyName}" product nameplate strictly below the light bar with zero distortion, zero letter drift, and zero flickering.`
      );
    } else if (isMacroDetailScene) {
      lines.push(
        `Macro engineering detail lock: keep every machined fastener, coil spring, brushed aluminum surface, seam gap, and tactile finish 100% rigid and geometry-locked as the camera glides past with natural real-world specular reflection roll-off.`
      );
    }

    lines.push(
      `Lighting & environment lock: crisp neutral-white overhead hangar lighting remains steady with natural realistic specular shifts across matte/metallic bodywork caused solely by the changing camera angle. Empty uncluttered industrial floor with strictly no other vehicles, no people, no riders, and no added props.`
    );

    if (effects.promptDirectives.length > 0) {
      lines.push(`Optional cinematic finish: ${effects.promptDirectives.join(', ')}.`);
    }

    lines.push(
      `Audio: completely silent video with zero audio track; strictly no engine noise, no ambient sound, no background music, no sound effects, or voiceover.`
    );
  } else if (isAmbiance) {
    const slot = getAmbianceTemplateSlot(scene.number);
    const isSceneZero = scene.number === 0;
    const soundProfile = clean(project.ambianceSoundscapeProfile || project.ambianceSoundscapeNote);
    const envMotionEn = normalizeToEnglish(
      anim.environmentalMovement || '',
      'Movimiento ambiental'
    ).normalizedText;
    const camNotesEn = normalizeToEnglish(
      anim.cameraNotes || '',
      'Notas de cámara'
    ).normalizedText;

    lines.push(
      `Animate the exact atmospheric world from the starting keyframe (${scene.aspectRatio}, ${anim.durationSeconds || scene.durationSeconds}s, ${framingSpec.shotLabelEn}) while preserving identical architecture, material textures, color grading, and lighting direction.`
    );

    if (isSceneZero) {
      lines.push(
        `Camera lock (Scene 00 Master Loop): 100% locked static tripod camera — strictly zero pan, zero tilt, zero zoom, zero dolly, and zero handheld drift so the clip loops seamlessly for long-form relaxation.`
      );
    } else {
      const camMove = camNotesEn
        ? stripPeriod(camNotesEn)
        : `${camMeta.english} (${intensityMeta.english}) with whisper-slow meditative cinema pacing`;
      lines.push(
        `Camera motion: ${camMove}. Ultra-smooth constant velocity with zero jitter, zero cuts, and zero geometry warping.`
      );
    }

    const naturalMotion = envMotionEn
      ? stripPeriod(envMotionEn)
      : 'subtle organic micro-motion only — gentle drifting dust motes or mist, delicate water ripples, soft foliage sway, and slow natural light shimmer';
    lines.push(`Environmental micro-motion: ${naturalMotion}. Architecture and primary structures remain completely solid and unwarped.`);

    if (effects.promptDirectives.length > 0) {
      lines.push(`Subtle atmospheric finish: ${effects.promptDirectives.join(', ')}.`);
    }

    const audioDesc = soundProfile
      ? `pure natural real-world environmental ambience only (${soundProfile})`
      : 'pure natural real-world environmental ambience matching the visible space';
    lines.push(
      `Audio: ${audioDesc}. Strictly no background music, no melody, no synthesizer pads, no beats, no voices, no narration, and no artificial sound effects.`
    );
  } else {
    const subjectMoveEn = normalizeToEnglish(anim.subjectMovement, 'Movimiento del sujeto').normalizedText;
    const envMoveEn = normalizeToEnglish(anim.environmentalMovement, 'Movimiento ambiental').normalizedText;
    const camNotesEn = normalizeToEnglish(anim.cameraNotes, 'Notas de cámara').normalizedText;
    const restrictionsEn = normalizeToEnglish(anim.motionRestrictions, 'Restricciones de movimiento').normalizedText;

    lines.push(
      `Animate from the exact starting keyframe of Scene ${String(scene.number).padStart(2, '0')} (${scene.aspectRatio}, ${anim.durationSeconds || scene.durationSeconds}s, ${framingSpec.shotLabelEn}), preserving exact subject identity, wardrobe, lighting, and spatial layout.`
    );

    const priorityLines = buildMotionPriorityPromptLines(motionPriority);
    if (priorityLines.length > 0) {
      lines.push(...priorityLines);
    } else {
      lines.push(
        `Camera movement: ${camMeta.english} (${intensityMeta.english}).`
      );
    }

    if (camNotesEn) {
      lines.push(`Camera choreography notes: ${stripPeriod(camNotesEn)}.`);
    }
    if (subjectMoveEn) {
      lines.push(`Subject motion: ${stripPeriod(subjectMoveEn)}.`);
    }
    if (envMoveEn) {
      lines.push(`Environmental motion: ${stripPeriod(envMoveEn)}.`);
    }
    if (effects.promptDirectives.length > 0) {
      lines.push(`Cinematic effects: ${effects.promptDirectives.join(', ')}.`);
    }
    if (restrictionsEn) {
      lines.push(`Motion restrictions: ${stripPeriod(restrictionsEn)}.`);
    } else {
      lines.push(
        `Motion restrictions: zero geometry warping, zero identity drift, zero unexpected cuts, and natural physically plausible inertia.`
      );
    }
  }

  const prompt = lines.filter(Boolean).join('\n\n');

  const validationReport: PromptValidationReport = {
    engineVersion: '1.3.2',
    mode: 'animation',
    sourceKeyframePriorityActive: hasApprovedKeyframe,
    sourceKeyframeStatusEs: hasApprovedKeyframe
      ? 'Keyframe aprobado activo: la animación hereda encuadre, identidad e iluminación de la imagen aprobada.'
      : 'Sin keyframe aprobado aún: la animación usa los parámetros actuales de dirección de escena.',
    detectedContradictions: [],
    autoResolvedConflicts: [],
    appliedOverrides: isTechVehicle
      ? [
          {
            id: 'anim_tech_silent_lock',
            categoryLabelEs: 'Regla Hi-Tech Sony',
            titleEs: 'Vehículo fijo + cámara continua + silencio total',
            detailEs: `Prompt bloqueado con "${resolveTechVehicleSonyProductName(project.name)}", vehículo 100% estacionado y audio 0%.`,
            severity: 'info',
          },
        ]
      : isAmbiance
        ? [
            {
              id: 'anim_ambiance_lock',
              categoryLabelEs: 'Regla Ambiance',
              titleEs:
                scene.number === 0
                  ? 'Escena 00: trípode fijo + bucle continuo + solo sonido natural'
                  : 'Movimiento contemplativo + solo sonido natural (sin música)',
              detailEs: 'Sin música ni voces; arquitectura rígida y micro-movimiento atmosférico orgánico.',
              severity: 'info',
            },
          ]
        : [],
    suppressedIrrelevant: [],
    activeCinematicEffects: effects.items,
    unresolvedWarnings: effects.items
      .filter((e) => !e.timingValid)
      .map((e) => ({
        id: `eff_timing_${e.id}`,
        categoryLabelEs: 'Efecto cinematográfico',
        titleEs: `Rango temporal inválido en ${e.labelEs}`,
        detailEs: e.timingErrorEs ?? 'Revisa inicio y fin del efecto.',
        severity: 'warning',
      })),
  };

  return {
    engineVersion: '1.3.2',
    prompt,
    sourceKeyframePriorityActive: hasApprovedKeyframe,
    activeCinematicEffects: effects.items,
    validationReport,
    subjectProfile,
    motionPriority,
  };
}
