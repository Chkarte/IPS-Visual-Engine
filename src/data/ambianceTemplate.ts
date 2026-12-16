import type {
  AnimationIntensityId,
  CameraMovementId,
  ShotSizeId,
} from '../types/project';

/**
 * Policy controlling how attached visual references interact with a given
 * Ambiance scene slot during image prompt compilation & AI generation:
 *
 * - `exact_clone`         (Scene 00): Preserve the exact original reference image
 *                         composition, subject, and lighting for a locked-camera loop.
 * - `reference_detail`    (Scenes 01 & 03): Stay visually faithful to the hero subject
 *                         or secondary elements from the reference image while shifting
 *                         to an intimate close-up / macro framing (no full wide layout copy).
 * - `reference_expansion` (Scene 02): Maintain the reference world's architecture,
 *                         terrain, materials, and atmosphere while revealing an implied
 *                         walking POV path not explicitly visible in the original frame.
 * - `dna_mood_only`       (Scenes 04–08): Use reference images strictly for color palette,
 *                         lighting, and atmospheric mood — build brand-new locations,
 *                         angles, and vistas born from the project's Visual DNA.
 */
export type AmbianceReferencePolicy =
  | 'exact_clone'
  | 'reference_detail'
  | 'reference_expansion'
  | 'dna_mood_only';

export type AmbianceSlotId =
  | 'clone_loop'
  | 'ref_hero_detail'
  | 'ref_unseen_path_pov'
  | 'ref_secondary_detail'
  | 'dna_low_angle_new'
  | 'dna_new_landscape_pov'
  | 'dna_material_detail'
  | 'dna_horizon_static_pov'
  | 'dna_closing_extreme_wide';

export interface AmbianceTemplateSlot {
  number: number;
  id: AmbianceSlotId;
  actEs: 'Acto I · Ancla y entrada' | 'Acto II · Expansión ADN' | 'Acto III · Contemplación y cierre';
  shortLabelEs: string;
  titleEs: string;
  directorBriefEs: string;
  directorSpecEn: string;
  referencePolicy: AmbianceReferencePolicy;
  recommendedShotSize: ShotSizeId;
  recommendedCameraAngle: string;
  recommendedCameraMovement: CameraMovementId;
  recommendedIntensity: AnimationIntensityId;
  recommendedDurationSeconds: number;
  loopFriendly: boolean;
}

/**
 * Universal 9-scene Director Master Blueprint (Scenes 00 -> 08) for Ambiance productions.
 * Theme-agnostic by design: works seamlessly for cyberpunk, religious/sacred, tropical beach,
 * moonlit night, deep nature, architecture, sci-fi, fantasy, or cozy interior worlds.
 */
export const AMBIANCE_DIRECTOR_TEMPLATE: readonly AmbianceTemplateSlot[] = [
  {
    number: 0,
    id: 'clone_loop',
    actEs: 'Acto I · Ancla y entrada',
    shortLabelEs: 'Clon ref · Loop fijo',
    titleEs: 'Imagen de referencia original (Loop fijo)',
    directorBriefEs:
      'Clon fiel de la imagen de referencia original con cámara fija bloqueada y animación ambiental continua en loop sutil.',
    directorSpecEn:
      'Exact visual anchor matching the original reference image composition, lighting, and atmosphere; locked static camera with subtle seamless looping environmental motion.',
    referencePolicy: 'exact_clone',
    recommendedShotSize: 'wide_shot',
    recommendedCameraAngle: 'A la altura de los ojos',
    recommendedCameraMovement: 'static',
    recommendedIntensity: 'subtle',
    recommendedDurationSeconds: 5,
    loopFriendly: true,
  },
  {
    number: 1,
    id: 'ref_hero_detail',
    actEs: 'Acto I · Ancla y entrada',
    shortLabelEs: 'Detalle sujeto ref',
    titleEs: 'Detalle e interacción del sujeto principal',
    directorBriefEs:
      'Plano de detalle íntimo o interacción táctil con el sujeto o foco principal de la imagen de referencia (persona, figura, objeto central o arquitectura protagónica).',
    directorSpecEn:
      'Intimate close-up detail or subtle tactile interaction with the primary hero subject or focal centerpiece from the reference image, shot from a fresh close vantage point (do not repeat the wide full layout).',
    referencePolicy: 'reference_detail',
    recommendedShotSize: 'close_up',
    recommendedCameraAngle: 'A la altura de los ojos',
    recommendedCameraMovement: 'dolly_in',
    recommendedIntensity: 'subtle',
    recommendedDurationSeconds: 5,
    loopFriendly: false,
  },
  {
    number: 2,
    id: 'ref_unseen_path_pov',
    actEs: 'Acto I · Ancla y entrada',
    shortLabelEs: 'POV sendero inédito',
    titleEs: 'POV caminando por sendero derivado',
    directorBriefEs:
      'POV inmersivo en primera persona caminando suavemente por un sendero, corredor, callejón, pasarela u orilla derivado del mundo de la referencia que no aparece explícitamente en la imagen original.',
    directorSpecEn:
      'Immersive first-person walking POV gliding smoothly along an implied path, corridor, alley, boardwalk, walkway, or shoreline belonging to the reference world yet not explicitly visible in the original frame.',
    referencePolicy: 'reference_expansion',
    recommendedShotSize: 'medium_wide',
    recommendedCameraAngle: 'A la altura de los ojos',
    recommendedCameraMovement: 'tracking',
    recommendedIntensity: 'subtle',
    recommendedDurationSeconds: 6,
    loopFriendly: false,
  },
  {
    number: 3,
    id: 'ref_secondary_detail',
    actEs: 'Acto I · Ancla y entrada',
    shortLabelEs: 'Detalle elementos ref',
    titleEs: 'Plano detalle de elementos de la referencia',
    directorBriefEs:
      'Plano detalle o macro sensorial de elementos secundarios, materiales, luces u objetos relevantes propios de la imagen de referencia.',
    directorSpecEn:
      'Tactile macro or tight close-up isolating meaningful secondary props, surfaces, light fixtures, flora, or architectural motifs native to the reference image.',
    referencePolicy: 'reference_detail',
    recommendedShotSize: 'extreme_close_up',
    recommendedCameraAngle: 'A la altura de los ojos',
    recommendedCameraMovement: 'static',
    recommendedIntensity: 'subtle',
    recommendedDurationSeconds: 5,
    loopFriendly: true,
  },
  {
    number: 4,
    id: 'dna_low_angle_new',
    actEs: 'Acto II · Expansión ADN',
    shortLabelEs: 'Contrapicado nuevo (ADN)',
    titleEs: 'Contrapicado de situación nueva (ADN)',
    directorBriefEs:
      'Plano contrapicado mirando hacia arriba ante una nueva situación, estructura vertical, cielo, bóveda, torre o dosel creado a partir del ADN visual.',
    directorSpecEn:
      'Dramatic low-angle upward shot revealing a brand-new vertical situation, structure, canopy, skyline, vault, or sky formation born purely from the Visual DNA (completely new location, not in the reference).',
    referencePolicy: 'dna_mood_only',
    recommendedShotSize: 'wide_shot',
    recommendedCameraAngle: 'Contrapicado',
    recommendedCameraMovement: 'tilt_up',
    recommendedIntensity: 'subtle',
    recommendedDurationSeconds: 6,
    loopFriendly: false,
  },
  {
    number: 5,
    id: 'dna_new_landscape_pov',
    actEs: 'Acto II · Expansión ADN',
    shortLabelEs: 'POV paisaje nuevo (ADN)',
    titleEs: 'POV de paisaje o escenario nuevo (ADN)',
    directorBriefEs:
      'POV contemplativo frente a un paisaje, distrito, santuario, costa o escenario completamente nuevo nacido del ADN visual.',
    directorSpecEn:
      'Expansive first-person vantage point overlooking an entirely new landscape, district, sanctuary, coast, or architectural vista created purely from the Visual DNA palette, lighting, and climate.',
    referencePolicy: 'dna_mood_only',
    recommendedShotSize: 'medium_wide',
    recommendedCameraAngle: 'A la altura de los ojos',
    recommendedCameraMovement: 'pan_right',
    recommendedIntensity: 'subtle',
    recommendedDurationSeconds: 6,
    loopFriendly: false,
  },
  {
    number: 6,
    id: 'dna_material_detail',
    actEs: 'Acto II · Expansión ADN',
    shortLabelEs: 'Detalle ADN',
    titleEs: 'Plano detalle de texturas y atmósfera (ADN)',
    directorBriefEs:
      'Plano detalle sensorial de materiales, reflejos, clima o elementos relevantes inspirados en el ADN visual dentro de un micro-escenario nuevo.',
    directorSpecEn:
      'Sensory close-up highlighting signature textures, materials, light reflections, or atmospheric phenomena defined by the Visual DNA in a fresh micro-setting.',
    referencePolicy: 'dna_mood_only',
    recommendedShotSize: 'close_up',
    recommendedCameraAngle: 'A la altura de los ojos',
    recommendedCameraMovement: 'dolly_in',
    recommendedIntensity: 'subtle',
    recommendedDurationSeconds: 5,
    loopFriendly: false,
  },
  {
    number: 7,
    id: 'dna_horizon_static_pov',
    actEs: 'Acto III · Contemplación y cierre',
    shortLabelEs: 'POV estático horizonte',
    titleEs: 'POV estático en línea de horizonte (ADN)',
    directorBriefEs:
      'POV estático con cámara fija perfectamente nivelada sobre la línea de horizonte de un escenario nuevo creado a partir del ADN visual.',
    directorSpecEn:
      'Meditative, rock-steady locked static POV anchored cleanly along the horizon line of a brand-new serene vista derived from the Visual DNA, emphasizing pure stillness and subtle ambient drift.',
    referencePolicy: 'dna_mood_only',
    recommendedShotSize: 'wide_shot',
    recommendedCameraAngle: 'A la altura de los ojos',
    recommendedCameraMovement: 'static',
    recommendedIntensity: 'subtle',
    recommendedDurationSeconds: 6,
    loopFriendly: true,
  },
  {
    number: 8,
    id: 'dna_closing_extreme_wide',
    actEs: 'Acto III · Contemplación y cierre',
    shortLabelEs: 'Gran plano general cierre',
    titleEs: 'Gran plano general de cierre (ADN)',
    directorBriefEs:
      'Gran plano general monumental abriendo la escala total del universo para cerrar la pieza Ambiance con serenidad y continuidad hacia el loop.',
    directorSpecEn:
      'Monumental extreme wide closing panorama gently pulling back or elevating to reveal the full scale of this world, resolving the ambiance piece serenely so it loops cleanly back to Scene 00.',
    referencePolicy: 'dna_mood_only',
    recommendedShotSize: 'extreme_wide',
    recommendedCameraAngle: 'A la altura de los ojos',
    recommendedCameraMovement: 'dolly_out',
    recommendedIntensity: 'subtle',
    recommendedDurationSeconds: 7,
    loopFriendly: false,
  },
];

/**
 * Returns the Ambiance Director Template slot for a given scene number (0..8),
 * or null if the scene number is outside the standard 9-scene template.
 */
export function getAmbianceTemplateSlot(sceneNumber: number): AmbianceTemplateSlot | null {
  return AMBIANCE_DIRECTOR_TEMPLATE.find((slot) => slot.number === sceneNumber) ?? null;
}

/**
 * Resolves the effective reference policy for any scene inside an Ambiance project.
 * Scenes beyond 08 default to `dna_mood_only` so extra scenes continue expanding the world.
 */
export function resolveAmbianceReferencePolicy(sceneNumber: number): AmbianceReferencePolicy {
  const slot = getAmbianceTemplateSlot(sceneNumber);
  if (slot) return slot.referencePolicy;
  return sceneNumber === 0 ? 'exact_clone' : 'dna_mood_only';
}

/**
 * Returns the ordered sequence of generated slots (Escenas 01..N, excluding Scene 00 which
 * is dedicated to the original reference image) to guide Gemini's Ambiance scene generator.
 * For sceneCount === 8 (default), returns the exact canonical 01..08 slots.
 */
export function getAmbianceGeneratedSlots(sceneCount: number): AmbianceTemplateSlot[] {
  const generatedPool = AMBIANCE_DIRECTOR_TEMPLATE.filter((s) => s.number >= 1);
  if (sceneCount === 8) return generatedPool;
  if (sceneCount < 8) {
    // Preserve balanced pacing across Acts I, II, III for smaller counts (4 or 6)
    if (sceneCount <= 4) {
      return [
        generatedPool[0], // 01 Hero detail
        generatedPool[1], // 02 Unseen path POV
        generatedPool[4], // 05 New landscape POV
        generatedPool[7], // 08 Closing extreme wide
      ].slice(0, sceneCount);
    }
    if (sceneCount === 6) {
      return [
        generatedPool[0], // 01 Hero detail
        generatedPool[1], // 02 Unseen path POV
        generatedPool[3], // 04 Low angle DNA
        generatedPool[4], // 05 New landscape POV
        generatedPool[6], // 07 Static horizon POV
        generatedPool[7], // 08 Closing extreme wide
      ];
    }
    return generatedPool.slice(0, sceneCount);
  }
  // For > 8 scenes (e.g. 10), include all 8 canonical slots plus extra DNA exploration slots before closing
  const extraCount = sceneCount - generatedPool.length;
  const beforeClosing = generatedPool.slice(0, -1);
  const closing = generatedPool[generatedPool.length - 1];
  const extras: AmbianceTemplateSlot[] = Array.from({ length: extraCount }, (_, i) => ({
    number: beforeClosing.length + i + 1,
    id: i % 2 === 0 ? 'dna_new_landscape_pov' : 'dna_material_detail',
    actEs: 'Acto II · Expansión ADN',
    shortLabelEs: i % 2 === 0 ? 'Escenario extra (ADN)' : 'Detalle extra (ADN)',
    titleEs:
      i % 2 === 0
        ? `Exploración adicional del universo (ADN ${i + 1})`
        : `Detalle atmosférico adicional (ADN ${i + 1})`,
    directorBriefEs:
      i % 2 === 0
        ? 'Nuevo espacio o perspectiva atmosférica original del ADN visual.'
        : 'Nuevo plano detalle sensorial de luz, clima o textura del ADN visual.',
    directorSpecEn:
      i % 2 === 0
        ? 'Fresh atmospheric vista or architectural space derived from the Visual DNA.'
        : 'Fresh sensory close-up of light, weather, or signature surface texture from the Visual DNA.',
    referencePolicy: 'dna_mood_only',
    recommendedShotSize: i % 2 === 0 ? 'wide_shot' : 'close_up',
    recommendedCameraAngle: 'A la altura de los ojos',
    recommendedCameraMovement: i % 2 === 0 ? 'pan_left' : 'static',
    recommendedIntensity: 'subtle',
    recommendedDurationSeconds: 5,
    loopFriendly: i % 2 === 1,
  }));
  return [...beforeClosing, ...extras, closing];
}

/**
 * Builds the concise Spanish + English Director Template specification block
 * passed to Gemini in `/api/gemini/bootstrap-project` for Ambiance productions.
 */
export function buildAmbianceTemplatePromptSpec(sceneCount: number): string {
  const slots = getAmbianceGeneratedSlots(sceneCount);
  const lines = [
    'PLANTILLA MAESTRA DE DIRECCIÓN AMBIANCE (ESTRUCTURA UNIFORME Y DIVERSA — ADAPTABLE A CUALQUIER TEMÁTICA):',
    '- Nota: La Escena 00 (clon fiel de la imagen de referencia original en loop con cámara fija) la crea automáticamente el motor; TÚ debes generar EXACTAMENTE las siguientes ' +
      `${slots.length} escenas en este orden exacto:`,
  ];

  slots.forEach((slot, idx) => {
    const seqNum = String(idx + 1).padStart(2, '0');
    const refRule =
      slot.referencePolicy === 'reference_detail'
        ? '[BASE: REFERENCIA — detalle cercano/táctil de elementos o sujeto real de la imagen sin copiar su encuadre amplio]'
        : slot.referencePolicy === 'reference_expansion'
          ? '[BASE: EXPANSIÓN DE REFERENCIA — recorrido POV por ruta/sendero implícito NO visible en la imagen original]'
          : '[BASE: ADN VISUAL — escenario/ángulo/paisaje COMPLETAMENTE NUEVO; usar referencia solo para color, luz y atmósfera]';
    lines.push(
      `  Escena ${seqNum} (${slot.shortLabelEs}) ${refRule}: ${slot.directorBriefEs} | shotSize recomendado: "${slot.recommendedShotSize}", cameraAngle: "${slot.recommendedCameraAngle}", cameraMovement: "${slot.recommendedCameraMovement}", intensity: "${slot.recommendedIntensity}", durationSeconds: ${slot.recommendedDurationSeconds}.`
    );
  });

  return lines.join('\n');
}
