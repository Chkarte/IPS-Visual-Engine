import {
  ResolvedFramingDefinition,
  resolveSceneCinematicEffects,
  resolveSceneReferenceControl,
} from '../../data/catalogs';
import {
  AdaptivePromptConfig,
  ConflictResolutionChoice,
  Project,
  Scene,
  VisualReference,
} from '../../types/project';
import { analyzeReferenceRelationships } from './referenceScopeAnalyzer';
import {
  classifyFilmGrainDirective,
  parseCoordinatedConstraintClauses,
} from './semanticSafety';
import {
  ConflictAnalysisResult,
  PromptConflictEntry,
  ReferenceScopeRelationship,
} from './types';

function cleanText(v: string | undefined): string {
  return (v ?? '').trim();
}

const WIDE_SHOT_TERMS =
  /\b(wide shot|extreme wide|full body|full-body|head to feet|head-to-feet|head to toe|full figure|entire body|sweeping vista|distant figure|establishing wide|plano general|gran plano general|cuerpo completo)\b/i;

const TIGHT_SHOT_TERMS =
  /\b(extreme close-up|extreme closeup|macro detail|tight close-up|head and upper shoulders|face fills the frame|primer[ií]simo primer plano|primer plano cerrado)\b/i;

const LOW_ANGLE_TERMS = /\b(low-angle|low angle|contrapicado|looking upward|from below)\b/i;
const HIGH_ANGLE_TERMS = /\b(high-angle|high angle|top-down|overhead|bird['’]?s-eye|picado|cenital|looking downward)\b/i;

const BACK_VIEW_TERMS = /\b(from behind|back view|seen from behind|rear view|facing away|de espaldas)\b/i;
const FRONT_VIEW_TERMS = /\b(facing camera|front-facing|frontal portrait|looking directly at camera|eye contact with camera|de frente a c[aá]mara)\b/i;

const SEATED_KNEELING_TERMS = /\b(seated|sitting|kneeling|crouching|lying down|sentado|sentada|arrodillado|agachado)\b/i;
const STANDING_WALKING_TERMS = /\b(standing upright|walking|running|climbing|striding|sprinting|de pie|caminando|corriendo|ascendiendo)\b/i;

const DARK_MOODY_LIGHT_TERMS = /\b(twilight|night|candlelight|candlelit|chiaroscuro|blue-hour|dim|overcast|moonlight|nocturn|penumbra|crep[uú]sculo|vela)\b/i;
const BRIGHT_DAY_LIGHT_TERMS = /\b(harsh midday|bright noon|high-key studio|blazing midday sunlight|bright sunny noon|mediod[ií]a brillante|luz de estudio plana)\b/i;

const EXPLICIT_COLOR_PROHIBITION_TERMS =
  /\b(neon|ne[oó]n|neones|oversaturated|hyper[- ]?saturated|vivid\s+colors?|saturated\s+colors?|fluorescent|bright\s+colors?|colores?\s+saturados?|colores?\s+ne[oó]n|hipersaturado)\b/i;
const VIVID_NEON_TERMS =
  /\b(vivid\s+neon|cyberpunk\s+neon|neon\s+(?:light|lighting|signs?|glow|accents?|colors?|reflections?)|hyper[- ]?saturated|oversaturated|fluorescent\s+neon|ne[oó]n\s+brillante|hipersaturado|luces?\s+de\s+ne[oó]n)\b/i;
const DNA_AUTHORIZED_VIVID_ACCENT_TERMS =
  /\b(neon|ne[oó]n|vivid|vibrant|saturated|emissive|fluorescent|electric\s+(?:cyan|blue|magenta|pink|green)|accent\s+color|color\s+accent|acento\s+(?:crom[aá]tico|de\s+color|ne[oó]n))\b/i;

const STATIC_CHARACTER_TERMS =
  /\b(standing\s+(?:completely\s+)?still|motionless|immobile|unmoving|remains\s+still|frozen\s+in\s+place|completely\s+static|inm[oó]vil|quieto|quieta|completamente\s+inm[oó]vil)\b/i;
const WALKING_MOVING_CHARACTER_TERMS =
  /\b(walking|striding|marching|running|sprinting|pacing|stepping\s+forward|approaching|advancing|caminando|avanzando|corriendo|marchando)\b/i;
const VISIBLE_FACIAL_EXPRESSION_TERMS =
  /\b(visible\s+facial\s+expression|expressive\s+face|detailed\s+facial\s+expression|facial\s+expression\s+visible|looking\s+directly\s+(?:at|into)\s+(?:the\s+)?camera|direct\s+eye\s+contact|clear\s+facial\s+features|expresi[oó]n\s+facial\s+visible|rostro\s+visible|contacto\s+visual\s+directo)\b/i;

/**
 * Detects and resolves contradictions across shot type, camera angle, orientation,
 * posture, cropping, scale, lighting, palette, reference scopes, character identity,
 * and locked Visual DNA (APE 1.2 Section 8: scope-aware reference intelligence).
 * Never mutates project Visual DNA.
 */
export function detectAndResolveConflicts(
  project: Project,
  scene: Scene,
  framingSpec: ResolvedFramingDefinition,
  orderedRefs: VisualReference[],
  config: AdaptivePromptConfig,
  precomputedRelationships?: ReferenceScopeRelationship[]
): ConflictAnalysisResult {
  const conflicts: PromptConflictEntry[] = [];
  const deprioritizedRefIds = new Set<string>();
  const userChoices = config.conflictResolutions ?? {};

  let suppressSceneLighting = false;
  let suppressDnaLighting = false;
  let suppressConflictingRefComposition = false;
  let suppressSceneColorTerms = false;
  let suppressFramingCustomOverride = false;
  let suppressDnaFilmGrain = false;
  let suppressGenericGrainNegation = false;
  let suppressDnaFacialMicrodetails = false;
  const appliedOverridesEs: string[] = [];
  const suppressedInstructionsEs: string[] = [];

  if (!config.conflictResolution) {
    return {
      conflicts: [],
      deprioritizedRefIds,
    };
  }

  const dna = project.visualDna;
  const locked = project.lockedDna;
  const sceneNarrative = [scene.narrativeDescription, scene.composition, scene.subjectAction]
    .filter(Boolean)
    .join(' ');

  const isTightLocked =
    framingSpec.enabled &&
    (framingSpec.shotSize === 'extreme_close_up' ||
      framingSpec.shotSize === 'close_up' ||
      framingSpec.shotSize === 'medium_close_up');
  const isWideLocked =
    framingSpec.enabled &&
    (framingSpec.shotSize === 'wide_shot' || framingSpec.shotSize === 'extreme_wide');

  // 1. Shot Type & Cropping conflict (exclude negative clauses like "no full-body"!)
  const positiveSceneNarrative = sceneNarrative.replace(
    /\b(?:no|without|never|avoid)\s+(?:full[- ]?body|wide\s+shot|extreme\s+wide|entire\s+body|lower\s+body)\b/gi,
    ''
  );
  if (isTightLocked && WIDE_SHOT_TERMS.test(positiveSceneNarrative)) {
    conflicts.push({
      id: 'conflict_shot_tight_vs_narrative_wide',
      severity: 'auto_resolved',
      domain: 'shot_type',
      domainLabelEs: 'Tipo de plano',
      titleEs: 'Conflicto entre Bloqueo de encuadre cerrado y texto de escena amplio',
      descriptionEs: `El tamaño de plano bloqueado (${framingSpec.shotCode}) contradice menciones de cuerpo completo o plano amplio en la descripción/composición.`,
      sourceA: `Bloqueo de encuadre (${framingSpec.shotCode})`,
      sourceB: 'Descripción / composición de escena',
      resolutionEs: `Se impone el recorte obligatorio ${framingSpec.shotCode} por encima de las menciones amplias heredadas.`,
      appliedRuleEs: 'El encuadre explícito y Framing Lock prevalecen sobre descripciones secundarias.',
      resolvable: false,
    });
  }

  const positiveCustomFraming = (framingSpec.customInstructions ?? '').replace(
    /\b(?:no|without|never|avoid)\s+(?:full[- ]?body|wide\s+shot|extreme\s+wide|entire\s+body|lower\s+body)\b/gi,
    ''
  );
  if (isTightLocked && positiveCustomFraming && WIDE_SHOT_TERMS.test(positiveCustomFraming)) {
    const id = 'conflict_cropping_lock_vs_custom';
    const choice: ConflictResolutionChoice | undefined = userChoices[id];
    if (choice === 'prefer_dna') {
      suppressFramingCustomOverride = true;
    }
    conflicts.push({
      id,
      severity: 'mandatory_warning',
      domain: 'cropping',
      domainLabelEs: 'Recorte',
      titleEs: 'Conflicto obligatorio: Bloqueo de encuadre vs. instrucciones personalizadas de recorte',
      descriptionEs: `El plano bloqueado (${framingSpec.shotCode}) excluye el cuerpo completo, pero tus instrucciones específicas de encuadre piden un encuadre amplio o completo.`,
      sourceA: `Bloqueo de encuadre (${framingSpec.shotCode})`,
      sourceB: 'Instrucciones específicas de encuadre',
      resolutionEs:
        choice === 'prefer_dna'
          ? 'Resuelto por usuario: priorizar límites estrictos del Bloqueo de encuadre.'
          : choice === 'prefer_scene'
            ? 'Resuelto por usuario: priorizar instrucciones específicas de encuadre.'
            : 'Requiere revisión del usuario: ambas directivas son obligatorias.',
      appliedRuleEs: 'Dos restricciones obligatorias en conflicto: se muestra advertencia al usuario.',
      resolvable: true,
      selectedChoice: choice,
      options: [
        { value: 'prefer_dna', labelEs: `Priorizar Bloqueo ${framingSpec.shotCode}` },
        { value: 'prefer_scene', labelEs: 'Priorizar instrucción personalizada' },
      ],
    });
  }

  if (isWideLocked && TIGHT_SHOT_TERMS.test(sceneNarrative)) {
    conflicts.push({
      id: 'conflict_shot_wide_vs_narrative_tight',
      severity: 'auto_resolved',
      domain: 'shot_type',
      domainLabelEs: 'Tipo de plano',
      titleEs: 'Conflicto entre plano abierto bloqueado y mención de primer plano',
      descriptionEs: `El tamaño de plano bloqueado (${framingSpec.shotCode}) contradice términos de primer plano en el texto de la escena.`,
      sourceA: `Bloqueo de encuadre (${framingSpec.shotCode})`,
      sourceB: 'Descripción / composición de escena',
      resolutionEs: `Se mantiene la escala abierta ${framingSpec.shotCode} como regla dominante.`,
      appliedRuleEs: 'El encuadre explícito prevalece sobre detalles secundarios.',
      resolvable: false,
    });
  }

  // 2. Subject Scale conflict with Shot Size
  if (
    framingSpec.enabled &&
    framingSpec.subjectScaleId === 'small' &&
    (framingSpec.shotSize === 'close_up' || framingSpec.shotSize === 'extreme_close_up')
  ) {
    conflicts.push({
      id: 'conflict_scale_small_on_cu',
      severity: 'mandatory_warning',
      domain: 'scale',
      domainLabelEs: 'Escala del sujeto',
      titleEs: 'Escala "Pequeño" en conflicto con plano cerrado',
      descriptionEs: `Se seleccionó escala "Pequeño" junto a ${framingSpec.shotCode}, donde el sujeto normalmente domina el cuadro.`,
      sourceA: `Tamaño de plano (${framingSpec.shotCode})`,
      sourceB: 'Escala del sujeto (Pequeño)',
      resolutionEs: 'Advertencia activa: verifica si deseas escala Dominante/Automática o un plano más abierto.',
      appliedRuleEs: 'Detección de incompatibilidad de escala y tipo de plano.',
      resolvable: true,
      selectedChoice: userChoices['conflict_scale_small_on_cu'],
      options: [
        { value: 'prefer_dna', labelEs: `Respetar escala natural de ${framingSpec.shotCode}` },
        { value: 'prefer_scene', labelEs: 'Mantener escala Pequeño explícita' },
      ],
    });
  } else if (
    framingSpec.enabled &&
    framingSpec.subjectScaleId === 'dominant' &&
    framingSpec.shotSize === 'extreme_wide'
  ) {
    conflicts.push({
      id: 'conflict_scale_dominant_on_ews',
      severity: 'mandatory_warning',
      domain: 'scale',
      domainLabelEs: 'Escala del sujeto',
      titleEs: 'Escala "Dominante" en conflicto con Gran plano general (EWS)',
      descriptionEs: 'El Gran plano general prioriza la vastedad del entorno con sujetos pequeños, pero la escala está forzada a Dominante.',
      sourceA: 'Gran plano general (EWS)',
      sourceB: 'Escala del sujeto (Dominante)',
      resolutionEs: 'Advertencia activa: elige si priorizar la escala del entorno o el protagonismo del sujeto.',
      appliedRuleEs: 'Detección de incompatibilidad entre escala y plano.',
      resolvable: true,
      selectedChoice: userChoices['conflict_scale_dominant_on_ews'],
      options: [
        { value: 'prefer_dna', labelEs: 'Priorizar vastedad EWS' },
        { value: 'prefer_scene', labelEs: 'Mantener escala Dominante' },
      ],
    });
  }

  // 3. Camera Angle conflict
  const angleText = cleanText(scene.cameraAngle);
  if (
    (LOW_ANGLE_TERMS.test(angleText) && HIGH_ANGLE_TERMS.test(sceneNarrative)) ||
    (HIGH_ANGLE_TERMS.test(angleText) && LOW_ANGLE_TERMS.test(sceneNarrative))
  ) {
    conflicts.push({
      id: 'conflict_camera_angle',
      severity: 'auto_resolved',
      domain: 'camera_angle',
      domainLabelEs: 'Ángulo de cámara',
      titleEs: 'Ángulo de cámara contradictorio entre selector y descripción',
      descriptionEs: `El ángulo seleccionado ("${angleText}") contradice la perspectiva descrita en la narrativa o composición.`,
      sourceA: `Ángulo de cámara ("${angleText}")`,
      sourceB: 'Texto de escena / composición',
      resolutionEs: `Se impone el ángulo explícito "${angleText}" en la jerarquía de cámara.`,
      appliedRuleEs: 'Los parámetros explícitos de cámara prevalecen sobre descripciones implícitas.',
      resolvable: false,
    });
  }

  // 4. Subject Orientation conflict (back view vs facing camera)
  const orientationSources = [
    scene.charactersInvolved,
    scene.subjectAction,
    scene.composition,
    ...orderedRefs.map((r) => resolveSceneReferenceControl(scene, r).instructions),
  ]
    .filter(Boolean)
    .join(' ');
  if (BACK_VIEW_TERMS.test(orientationSources) && FRONT_VIEW_TERMS.test(orientationSources)) {
    conflicts.push({
      id: 'conflict_subject_orientation',
      severity: 'mandatory_warning',
      domain: 'orientation',
      domainLabelEs: 'Orientación del sujeto',
      titleEs: 'Orientación contradictoria (de espaldas vs. de frente a cámara)',
      descriptionEs: 'La escena o las instrucciones de referencia piden simultáneamente ver al sujeto de espaldas y de frente a cámara.',
      sourceA: 'Indicaciones de vista posterior',
      sourceB: 'Indicaciones de vista frontal',
      resolutionEs:
        userChoices['conflict_subject_orientation'] === 'prefer_scene'
          ? 'Resuelto por usuario: priorizar la dirección de acción de la escena.'
          : 'Revisa acción del sujeto e instrucciones de referencia para fijar una única orientación.',
      appliedRuleEs: 'Conflicto de orientación espacial del sujeto.',
      resolvable: true,
      selectedChoice: userChoices['conflict_subject_orientation'],
      options: [
        { value: 'prefer_scene', labelEs: 'Priorizar acción de escena' },
        { value: 'prefer_reference', labelEs: 'Priorizar referencia de pose' },
      ],
    });
  }

  // 5. Posture conflict
  const poseRefs = orderedRefs.filter(
    (r) => resolveSceneReferenceControl(scene, r).role === 'pose'
  );
  const postureText = [
    scene.subjectAction,
    ...poseRefs.map((r) => resolveSceneReferenceControl(scene, r).instructions),
  ]
    .filter(Boolean)
    .join(' ');
  if (SEATED_KNEELING_TERMS.test(postureText) && STANDING_WALKING_TERMS.test(postureText)) {
    conflicts.push({
      id: 'conflict_posture_mismatch',
      severity: 'mandatory_warning',
      domain: 'posture',
      domainLabelEs: 'Postura del personaje',
      titleEs: 'Postura contradictoria detectada (sentado/arrodillado vs. de pie/en marcha)',
      descriptionEs: 'La acción del sujeto y las notas de postura describen poses físicamente incompatibles en un mismo fotograma.',
      sourceA: 'Acción del sujeto',
      sourceB: poseRefs.length > 0 ? 'Referencia de Pose' : 'Descripción de postura',
      resolutionEs:
        userChoices['conflict_posture_mismatch'] === 'prefer_reference'
          ? 'Resuelto por usuario: seguir postura de la referencia de Pose.'
          : userChoices['conflict_posture_mismatch'] === 'prefer_scene'
            ? 'Resuelto por usuario: priorizar postura escrita en Acción del sujeto.'
            : 'Se requiere elegir qué postura domina el fotograma.',
      appliedRuleEs: 'Detección de contradicción biomecánica en postura.',
      resolvable: true,
      selectedChoice: userChoices['conflict_posture_mismatch'],
      options: [
        { value: 'prefer_scene', labelEs: 'Priorizar Acción del sujeto' },
        { value: 'prefer_reference', labelEs: 'Priorizar Referencia de Pose' },
      ],
    });
  }

  // 6. Lighting conflict: Locked Visual DNA lighting vs explicit scene lighting
  const dnaLight = cleanText(dna.lightingDirectionIntensity);
  const sceneLight = cleanText(scene.lighting);
  if (
    dnaLight &&
    sceneLight &&
    ((DARK_MOODY_LIGHT_TERMS.test(dnaLight) && BRIGHT_DAY_LIGHT_TERMS.test(sceneLight)) ||
      (BRIGHT_DAY_LIGHT_TERMS.test(dnaLight) && DARK_MOODY_LIGHT_TERMS.test(sceneLight)))
  ) {
    const id = 'conflict_lighting_dna_vs_scene';
    const choice = userChoices[id];
    if (locked.lightingDirectionIntensity) {
      if (choice === 'prefer_scene') {
        suppressDnaLighting = true;
      } else {
        suppressSceneLighting = choice === 'prefer_dna';
      }
      conflicts.push({
        id,
        severity: 'mandatory_warning',
        domain: 'lighting',
        domainLabelEs: 'Iluminación',
        titleEs: 'Conflicto obligatorio: Iluminación bloqueada del ADN vs. iluminación de escena',
        descriptionEs: 'El ADN visual bloqueado define una atmósfera lumínica opuesta a la escrita en la iluminación de esta escena.',
        sourceA: 'ADN visual [BLOQUEADO] — Iluminación',
        sourceB: 'Iluminación de la escena',
        resolutionEs:
          choice === 'prefer_dna'
            ? 'Resuelto por usuario: aplicar estrictamente la iluminación bloqueada del ADN.'
            : choice === 'prefer_scene'
              ? 'Resuelto por usuario: priorizar la iluminación de la escena (sin modificar el ADN guardado).'
              : 'Advertencia activa: dos reglas obligatorias en conflicto. El ADN visual original permanece intacto.',
        appliedRuleEs: 'Nunca se modifica el ADN bloqueado en silencio; el usuario decide la prioridad para este prompt.',
        resolvable: true,
        selectedChoice: choice,
        options: [
          { value: 'prefer_dna', labelEs: 'Priorizar ADN bloqueado' },
          { value: 'prefer_scene', labelEs: 'Priorizar iluminación de escena' },
          { value: 'keep_both', labelEs: 'Combinar como matiz local' },
        ],
      });
    } else {
      suppressDnaLighting = true;
      conflicts.push({
        id,
        severity: 'auto_resolved',
        domain: 'lighting',
        domainLabelEs: 'Iluminación',
        titleEs: 'Iluminación de escena prevalece sobre valor base no bloqueado del ADN',
        descriptionEs: 'La iluminación explícita de la escena difiere de la iluminación base (no bloqueada) del ADN.',
        sourceA: 'Iluminación de la escena',
        sourceB: 'ADN visual (no bloqueado)',
        resolutionEs: 'Se aplica la iluminación explícita de la escena.',
        appliedRuleEs: 'La dirección explícita de escena prevalece sobre valores ambientales no obligatorios.',
        resolvable: false,
      });
    }
  }

  // 7. Color Palette / Visual Restrictions conflict with locked DNA (APE 1.2.3 Color Neutrality)
  //    Distinguishes a desaturated/muted base palette (which can legitimately carry vivid/neon
  //    accents or monochromatic accent colors) from an EXPLICIT global color prohibition.
  const dnaColorRuleClauses = parseCoordinatedConstraintClauses(
    [dna.saturationAndContrast, dna.colorGrading, dna.visualRestrictions]
      .filter(Boolean)
      .join('. ')
  );
  const dnaExplicitlyProhibitsVividOrNeon = dnaColorRuleClauses.some(
    (c) => c.polarity === 'negative' && EXPLICIT_COLOR_PROHIBITION_TERMS.test(c.text)
  );

  const dnaPositiveColorText = [
    ...dnaColorRuleClauses.filter((c) => c.polarity === 'positive').map((c) => c.text),
    ...parseCoordinatedConstraintClauses(dna.lightingDirectionIntensity ?? '')
      .filter((c) => c.polarity === 'positive')
      .map((c) => c.text),
    ...dna.colorPalette.map((sw) => `${sw.name} ${sw.usage}`),
  ]
    .filter(Boolean)
    .join('. ');
  const dnaAuthorizesVividAccents = DNA_AUTHORIZED_VIVID_ACCENT_TERMS.test(dnaPositiveColorText);

  const sceneColorPositiveText = parseCoordinatedConstraintClauses(
    [
      scene.narrativeDescription,
      scene.lighting,
      scene.locationAndEnvironment,
      ...orderedRefs.map((r) => resolveSceneReferenceControl(scene, r).instructions),
    ]
      .filter(Boolean)
      .join('. ')
  )
    .filter((c) => c.polarity === 'positive')
    .map((c) => c.text)
    .join('. ');

  if (
    dnaExplicitlyProhibitsVividOrNeon &&
    !dnaAuthorizesVividAccents &&
    VIVID_NEON_TERMS.test(sceneColorPositiveText)
  ) {
    const isLockedColor =
      locked.colorPalette || locked.saturationAndContrast || locked.visualRestrictions;
    const id = 'conflict_color_palette_locked';
    const choice = userChoices[id];
    if (isLockedColor) {
      if (choice === 'prefer_dna') {
        suppressSceneColorTerms = true;
      }
      conflicts.push({
        id,
        severity: 'mandatory_warning',
        domain: 'color_palette',
        domainLabelEs: 'Paleta de color',
        titleEs: 'Conflicto entre restricción cromática explícita bloqueada y colores solicitados en escena',
        descriptionEs:
          'El ADN visual bloqueado prohíbe explícitamente colores neón o sobresaturados, pero la escena o sus referencias los solicitan.',
        sourceA: 'ADN visual [BLOQUEADO] — Restricciones / Paleta',
        sourceB: 'Descripción de escena / referencias',
        resolutionEs:
          choice === 'prefer_dna'
            ? 'Resuelto por usuario: imponer la restricción cromática bloqueada del proyecto.'
            : choice === 'prefer_scene'
              ? 'Resuelto por usuario: permitir acentos cromáticos de escena sin alterar el ADN guardado.'
              : 'Advertencia activa: confirma si mantener la restricción bloqueada del proyecto.',
        appliedRuleEs:
          'Las prohibiciones cromáticas explícitas y bloqueadas del proyecto prevalecen salvo decisión explícita del usuario.',
        resolvable: true,
        selectedChoice: choice,
        options: [
          { value: 'prefer_dna', labelEs: 'Imponer restricción del proyecto' },
          { value: 'prefer_scene', labelEs: 'Permitir acento de escena' },
        ],
      });
    }
  }

  // 8. Reference Composition vs Framing Lock conflict
  const compFramingRefs = orderedRefs.filter((r) => {
    const role = resolveSceneReferenceControl(scene, r).role;
    return role === 'composition_framing' || role === 'framing' || role === 'composition';
  });
  if (framingSpec.enabled && compFramingRefs.length > 0) {
    suppressConflictingRefComposition = true;
    conflicts.push({
      id: 'conflict_ref_comp_vs_framing_lock',
      severity: 'auto_resolved',
      domain: 'reference_role',
      domainLabelEs: 'Función de referencia',
      titleEs: 'Referencias de composición/encuadre subordinadas al Bloqueo de encuadre',
      descriptionEs: `${compFramingRefs.length} referencia(s) tienen rol de composición/encuadre mientras Framing Lock (${framingSpec.shotCode}) está activo.`,
      sourceA: `Bloqueo de encuadre (${framingSpec.shotCode})`,
      sourceB: compFramingRefs.map((r) => r.name).join(', '),
      resolutionEs: `Se adapta la composición de referencia estrictamente dentro de los límites bloqueados de ${framingSpec.shotCode}.`,
      appliedRuleEs: 'Las instrucciones explícitas de composición y Framing Lock anulan el encuadre heredado de referencias.',
      resolvable: false,
    });
  }

  // 9. Character Identity / Locked DNA vs Reference appearance override
  const charRefs = orderedRefs.filter((r) => {
    const role = resolveSceneReferenceControl(scene, r).role;
    return role === 'character_identity' || role === 'mask_object_design';
  });
  if (charRefs.length > 0) {
    const forcingFramingCharRef = charRefs.find((r) => {
      const inst = resolveSceneReferenceControl(scene, r).instructions.replace(
        /\b(?:do not inherit|never inherit|no|without)\s+[^.;]+/gi,
        ''
      );
      return isTightLocked && WIDE_SHOT_TERMS.test(inst);
    });
    if (forcingFramingCharRef) {
      conflicts.push({
        id: `conflict_char_ref_framing_${forcingFramingCharRef.id}`,
        severity: 'auto_resolved',
        domain: 'character_identity',
        domainLabelEs: 'Identidad de personaje',
        titleEs: `Aislamiento aplicado sobre "${forcingFramingCharRef.name}"`,
        descriptionEs: `La referencia de identidad menciona cuerpo completo/encuadre amplio, pero el plano bloqueado es ${framingSpec.shotCode}.`,
        sourceA: `Bloqueo de encuadre (${framingSpec.shotCode})`,
        sourceB: `Referencia "${forcingFramingCharRef.name}"`,
        resolutionEs: `Se extrae únicamente la identidad/materiales sin heredar el encuadre original.`,
        appliedRuleEs: 'Separación estricta entre identidad del sujeto y composición/encuadre.',
        resolvable: false,
      });
    }

    if (locked.characterDesign && cleanText(dna.characterDesign)) {
      const contradictingCharRef = charRefs.find((r) =>
        /\b(different face|change face|ignore character dna|replace mask|new face|cambiar rostro|ignorar adn)\b/i.test(
          resolveSceneReferenceControl(scene, r).instructions
        )
      );
      if (contradictingCharRef) {
        conflicts.push({
          id: `conflict_locked_dna_char_${contradictingCharRef.id}`,
          severity: 'auto_resolved',
          domain: 'locked_dna',
          domainLabelEs: 'ADN visual bloqueado',
          titleEs: 'Identidad bloqueada en ADN prevalece sobre alteración en referencia',
          descriptionEs: `Las notas de "${contradictingCharRef.name}" contradicen las reglas bloqueadas de Diseño de personajes.`,
          sourceA: 'ADN visual [BLOQUEADO] — Diseño de personajes',
          sourceB: `Referencia "${contradictingCharRef.name}"`,
          resolutionEs: 'Se mantiene la identidad bloqueada del ADN visual sin modificar los datos del proyecto.',
          appliedRuleEs: 'Las restricciones bloqueadas de identidad prevalecen sobre apariencia conflictiva en referencias.',
          resolvable: false,
        });
      }
    }
  }

  // 10. Scope-Aware Multi-Reference Relationship Evaluation (APE 1.2 Section 8)
  // Complementary and Overlapping Compatible pairs NEVER produce false-positive conflict warnings!
  const relationships =
    precomputedRelationships ?? analyzeReferenceRelationships(scene, orderedRefs);

  for (const rel of relationships) {
    if (rel.classification === 'complementary' || rel.classification === 'overlapping_compatible') {
      continue;
    }

    const isIdentityScope =
      rel.scopesA.includes('character_identity') ||
      rel.scopesA.includes('facial_identity') ||
      rel.scopesA.includes('mask_helmet_geometry') ||
      rel.scopesB.includes('character_identity') ||
      rel.scopesB.includes('facial_identity') ||
      rel.scopesB.includes('mask_helmet_geometry');

    if (rel.classification === 'explicitly_contradictory') {
      conflicts.push({
        id: `conflict_ref_contradiction_${rel.id}`,
        severity: 'mandatory_warning',
        domain: isIdentityScope ? 'character_identity' : 'reference_role',
        domainLabelEs: isIdentityScope ? 'Identidad de personaje' : 'Función de referencia',
        titleEs: `Contradicción explícita entre "${rel.refAName}" y "${rel.refBName}"`,
        descriptionEs: rel.explanationEs,
        sourceA: rel.refAName,
        sourceB: rel.refBName,
        resolutionEs:
          'Corrige las instrucciones individuales de las referencias para eliminar la contradicción directa.',
        appliedRuleEs: 'Las instrucciones explícitamente contradictorias entre referencias requieren revisión.',
        resolvable: false,
      });
    } else if (rel.classification === 'ambiguous') {
      conflicts.push({
        id: `conflict_ref_ambiguous_${rel.id}`,
        severity: 'mandatory_warning',
        domain: isIdentityScope ? 'character_identity' : 'reference_role',
        domainLabelEs: isIdentityScope ? 'Identidad de personaje' : 'Función de referencia',
        titleEs: `Alcance ambiguo en "${rel.sharedRoleEs}" ("${rel.refAName}" y "${rel.refBName}")`,
        descriptionEs: rel.explanationEs,
        sourceA: rel.refAName,
        sourceB: rel.refBName,
        resolutionEs:
          'Añade una instrucción breve a cada referencia indicando qué elemento exacto aporta (p. ej. vestuario vs. rasgos faciales o accesorios).',
        appliedRuleEs: 'Solo se advierte ambigüedad cuando las referencias comparten rol sin alcances diferenciados.',
        resolvable: false,
      });
    } else if (rel.classification === 'potentially_conflicting') {
      conflicts.push({
        id: `conflict_ref_overlap_${rel.id}`,
        severity: 'mandatory_warning',
        domain: isIdentityScope ? 'character_identity' : 'reference_role',
        domainLabelEs: isIdentityScope ? 'Identidad de personaje' : 'Función de referencia',
        titleEs: `Posible solapamiento de alcance en "${rel.sharedRoleEs}"`,
        descriptionEs: rel.explanationEs,
        sourceA: rel.refAName,
        sourceB: rel.refBName,
        resolutionEs:
          'Diferencia la prioridad o acota el sub-alcance de cada referencia si deseas evitar mezcla de rasgos.',
        appliedRuleEs: 'Detección granular de sub-alcances superpuestos con igual prioridad.',
        resolvable: false,
      });
    }
  }

  // 11. Generic Positive vs. Negative Directive Conflict Detection (APE 1.2.1)
  // Detects genuine contradictions where positive scene/reference instructions request an attribute
  // explicitly prohibited in locked Visual DNA restrictions or scene negative restrictions,
  // while preserving meaningful distinctions (e.g. organic 35mm film grain vs. artificial grain).
  const restrictionSources: { text: string; sourceLabelEs: string; locked: boolean }[] = [];
  if (cleanText(dna.visualRestrictions)) {
    restrictionSources.push({
      text: dna.visualRestrictions,
      sourceLabelEs: locked.visualRestrictions
        ? 'ADN visual [BLOQUEADO] — Restricciones'
        : 'ADN visual — Restricciones',
      locked: Boolean(locked.visualRestrictions),
    });
  }
  if (cleanText(scene.negativeInstructions)) {
    restrictionSources.push({
      text: scene.negativeInstructions,
      sourceLabelEs: 'Restricciones de la escena',
      locked: true,
    });
  }

  if (restrictionSources.length > 0) {
    // Build positive-only scene & reference text (strip out any inline negated clauses first!)
    const rawPositiveSceneFields = [
      scene.narrativeDescription,
      scene.charactersInvolved,
      scene.subjectAction,
      scene.locationAndEnvironment,
      scene.lighting,
      scene.composition,
      ...orderedRefs.map((r) => resolveSceneReferenceControl(scene, r).instructions),
    ]
      .filter(Boolean)
      .join('. ');

    const positiveOnlyClauses = parseCoordinatedConstraintClauses(rawPositiveSceneFields)
      .filter((c) => c.polarity === 'positive')
      .map((c) => c.text.toLowerCase())
      .join(' . ');

    const seenPolarityConflictCores = new Set<string>();

    for (const src of restrictionSources) {
      const parsed = parseCoordinatedConstraintClauses(src.text);
      for (const item of parsed) {
        if (item.polarity !== 'negative') continue;
        const core = item.corePhrase
          .toLowerCase()
          .replace(/^(any|the|a|an)\s+/i, '')
          .replace(/\.+$/, '')
          .trim();
        if (core.length < 4 || seenPolarityConflictCores.has(core)) continue;
        // Skip generic framing/reference mechanics handled by sections 1–9
        if (
          /\b(framing|composition|waist|arms|torso|legs|feet|hips|background|text|watermark|logo|deformation|distort|morph)\b/i.test(
            core
          )
        ) {
          continue;
        }
        // Preserve organic 35mm film grain vs. prohibited artificial/digital grain distinction
        if (/\b(artificial|synthetic|fake|digital)\s+(grain|noise)\b/i.test(core)) {
          const explicitArtificialPattern =
            /\b(artificial\s+grain|synthetic\s+grain|fake\s+grain|digital\s+grain|heavy\s+digital\s+noise)\b/i;
          if (!explicitArtificialPattern.test(positiveOnlyClauses)) {
            continue;
          }
        }

        const escapedCore = core.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const matchRx = new RegExp(`\\b${escapedCore}\\b`, 'gi');
        let hasGenuinePositiveMention = false;
        for (const m of positiveOnlyClauses.matchAll(matchRx)) {
          const prefixWindow = positiveOnlyClauses.slice(Math.max(0, (m.index ?? 0) - 36), m.index ?? 0);
          if (
            /\b(?:free\s+of|devoid\s+of|empty\s+of|clear\s+of|void\s+of|without|lacking|absent|no|zero|never|avoid|sin|libre\s+de|carente\s+de)(?:\s+(?:any|all|the|a|an|visible|human))*\s*$/i.test(
              prefixWindow
            )
          ) {
            continue;
          }
          hasGenuinePositiveMention = true;
          break;
        }
        if (hasGenuinePositiveMention) {
          // Avoid duplicating the existing neon/palette conflict if already emitted
          if (
            /\bneon\b/i.test(core) &&
            conflicts.some((c) => c.id === 'conflict_color_palette_locked')
          ) {
            continue;
          }
          seenPolarityConflictCores.add(core);
          conflicts.push({
            id: `conflict_polarity_${core.replace(/[^a-z0-9]+/g, '_').slice(0, 32)}`,
            severity: 'mandatory_warning',
            domain: 'polarity_conflict',
            domainLabelEs: 'Conflicto positivo/negativo',
            titleEs: `Contradicción directa con restricción negativa ("${item.text}")`,
            descriptionEs: `La descripción positiva de la escena o referencias solicita "${core}", pero ${src.sourceLabelEs} lo prohíbe explícitamente ("${item.text}").`,
            sourceA: src.sourceLabelEs,
            sourceB: 'Descripción positiva de escena / referencias',
            resolutionEs:
              'Se conservan ambas instrucciones con su polaridad original sin invertirlas; revisa la escena o las restricciones para resolver la contradicción.',
            appliedRuleEs:
              'Detección de conflictos reales entre directivas positivas y restricciones negativas sin silenciar ni invertir polaridad.',
            resolvable: false,
          });
        }
      }
    }
  }

  // 12. APE 1.2.3 Contextual Priority Resolution:
  //     Priority: 1) Approved Keyframe (animation) > 2) Explicit Scene > 3) Explicit Cinematic Effect
  //               > 4) Scene Negatives > 5) Global Visual DNA > 6) Generic Defaults.

  // 12A. Film Grain (Negation-Aware & Medium-Aware Reconciliation)
  const cinematicEffects = resolveSceneCinematicEffects(scene);
  const filmGrainEffectEnabled = cinematicEffects.filmGrain.enabled;
  const dnaFilmGrainClass = classifyFilmGrainDirective(dna.filmGrain);
  const dnaPhotoTreatmentGrainClass = classifyFilmGrainDirective(dna.photographicTreatment);
  const dnaHasPositiveFilmGrain =
    dnaFilmGrainClass.kind === 'positive_film_grain' ||
    dnaPhotoTreatmentGrainClass.kind === 'positive_film_grain';

  const sceneNegRaw = [scene.negativeInstructions, scene.animation?.motionRestrictions]
    .filter(Boolean)
    .join('. ');
  const sceneGrainClass = classifyFilmGrainDirective(sceneNegRaw);
  const dnaRestrictionGrainClass = classifyFilmGrainDirective(dna.visualRestrictions);

  // Only a COMPLETE prohibition ("No film grain") triggers grain suppression/override;
  // an intensity limitation ("Avoid excessive film grain", "Zero artificial noise or heavy film grain")
  // remains compatible with subtle organic grain.
  const sceneProhibitsGeneralFilmGrain = sceneGrainClass.kind === 'complete_prohibition';
  const dnaProhibitsGeneralFilmGrain = dnaRestrictionGrainClass.kind === 'complete_prohibition';

  if (filmGrainEffectEnabled) {
    suppressGenericGrainNegation = true;
    if (sceneProhibitsGeneralFilmGrain || dnaProhibitsGeneralFilmGrain) {
      appliedOverridesEs.push(
        'Efecto opcional Grano cinematográfico activado: prevalece sobre prohibiciones genéricas de grano en esta escena.'
      );
      conflicts.push({
        id: 'conflict_effect_film_grain_vs_negative',
        severity: 'auto_resolved',
        domain: 'cinematic_effect',
        domainLabelEs: 'Efecto cinematográfico',
        titleEs: 'Grano cinematográfico activado prevalece sobre restricción genérica de grano',
        descriptionEs:
          'El efecto opcional Grano cinematográfico está activado explícitamente para esta escena, contradiciendo la prohibición genérica de grano.',
        sourceA: 'Efecto opcional: Grano cinematográfico (activo)',
        sourceB: sceneProhibitsGeneralFilmGrain
          ? 'Restricciones negativas de la escena'
          : 'Restricciones globales del ADN visual',
        resolutionEs:
          'Se incluye la instrucción positiva de grano con la intensidad seleccionada y se suprime la prohibición genérica contradictoria.',
        appliedRuleEs:
          'Jerarquía APE 1.2.3: un efecto cinematográfico activado intencionalmente prevalece sobre restricciones genéricas.',
        resolvable: false,
      });
    }
  } else if (!filmGrainEffectEnabled && sceneProhibitsGeneralFilmGrain && dnaHasPositiveFilmGrain) {
    suppressDnaFilmGrain = true;
    appliedOverridesEs.push(
      'Restricción negativa de escena ("sin grano") anula el grano fílmico del ADN visual global solo para este prompt.'
    );
    suppressedInstructionsEs.push(
      `Grano fílmico del ADN global suprimido contextualmente: "${cleanText(dna.filmGrain)}"`
    );
    conflicts.push({
      id: 'conflict_dna_film_grain_vs_scene_ban',
      severity: 'auto_resolved',
      domain: 'cinematic_effect',
      domainLabelEs: 'Grano cinematográfico / ADN',
      titleEs: 'Prohibición de grano de la escena prevalece sobre grano fílmico del ADN visual',
      descriptionEs:
        'El ADN visual global describe grano fílmico positivo, pero esta escena prohíbe explícitamente el grano fílmico y el efecto opcional está desactivado.',
      sourceA: 'Restricción negativa de la escena (sin grano fílmico)',
      sourceB: 'ADN visual global — Grano fílmico',
      resolutionEs:
        'Se suprime la instrucción positiva de grano en este prompt para mantener una imagen limpia sin modificar el ADN guardado.',
      appliedRuleEs:
        'Jerarquía APE 1.2.3: las instrucciones negativas explícitas de escena tienen autoridad sobre el ADN visual global.',
      resolvable: false,
    });
  }

  // 12B. Semantic contradiction: Static character vs. Walking / Moving character within explicit scene instructions
  const explicitMotionSources = [
    scene.subjectAction,
    scene.narrativeDescription,
    scene.composition,
  ]
    .filter(Boolean)
    .join('. ');
  const positiveMotionText = parseCoordinatedConstraintClauses(explicitMotionSources)
    .filter((c) => c.polarity === 'positive')
    .map((c) => c.text)
    .join('. ');

  if (
    STATIC_CHARACTER_TERMS.test(positiveMotionText) &&
    WALKING_MOVING_CHARACTER_TERMS.test(positiveMotionText)
  ) {
    conflicts.push({
      id: 'conflict_semantic_static_vs_walking',
      severity: 'mandatory_warning',
      domain: 'posture',
      domainLabelEs: 'Dinámica del sujeto',
      titleEs: 'Contradicción explícita en escena: personaje inmóvil vs. personaje caminando/en movimiento',
      descriptionEs:
        'Las instrucciones de la escena describen simultáneamente al personaje completamente inmóvil y caminando o desplazándose.',
      sourceA: 'Instrucción de personaje estático/inmóvil',
      sourceB: 'Instrucción de personaje caminando/en movimiento',
      resolutionEs:
        'Requiere aclaración del usuario: define una sola acción coherente en la dirección de escena.',
      appliedRuleEs:
        'APE 1.2.3: cuando dos instrucciones explícitas de escena se contradicen, se solicita aclaración en lugar de elegir en silencio.',
      resolvable: false,
    });
  }

  // 12C. Semantic contradiction: Rear-facing character vs. Visible facial expression
  const rearCheckText = [
    scene.charactersInvolved,
    scene.subjectAction,
    scene.composition,
    scene.narrativeDescription,
  ]
    .filter(Boolean)
    .join('. ');
  const isRearCharacterScene = BACK_VIEW_TERMS.test(rearCheckText);
  if (isRearCharacterScene) {
    suppressDnaFacialMicrodetails = true;
    suppressedInstructionsEs.push(
      'Requisitos de microdetalles o expresión facial del ADN suprimidos (personaje orientado de espaldas).'
    );
    if (VISIBLE_FACIAL_EXPRESSION_TERMS.test(rearCheckText)) {
      conflicts.push({
        id: 'conflict_semantic_rear_vs_facial_expression',
        severity: 'mandatory_warning',
        domain: 'orientation',
        domainLabelEs: 'Orientación y rostro',
        titleEs: 'Contradicción explícita en escena: personaje de espaldas vs. expresión facial visible',
        descriptionEs:
          'La escena indica que el personaje está orientado de espaldas pero también solicita expresión facial visible o contacto visual frontal.',
        sourceA: 'Orientación de espaldas (rear-facing)',
        sourceB: 'Expresión facial visible / mirada a cámara',
        resolutionEs:
          'Requiere aclaración del usuario: confirma si el personaje permanece de espaldas (silueta/vestuario) o gira hacia cámara.',
        appliedRuleEs:
          'APE 1.2.3: no se exige expresión facial visible en personajes de espaldas y se advierte cualquier contradicción explícita.',
        resolvable: false,
      });
    }
  }

  // 12D. APE 1.3.0 Framing Authority diagnostic: full-body or wide reference vs tighter locked shot
  const isTightOrMediumLocked =
    framingSpec.enabled &&
    (framingSpec.shotSize === 'extreme_close_up' ||
      framingSpec.shotSize === 'close_up' ||
      framingSpec.shotSize === 'medium_close_up' ||
      framingSpec.shotSize === 'medium_shot');

  if (isTightOrMediumLocked && orderedRefs.length > 0) {
    for (const ref of orderedRefs) {
      const ctrl = resolveSceneReferenceControl(scene, ref);
      const refMetaText = `${ref.name} ${ref.description ?? ''} ${ctrl.instructions ?? ''}`;
      const positiveRefMeta = refMetaText.replace(
        /\b(?:no|without|never|avoid|do\s+not)\s+(?:full[- ]?body|wide\s+shot|entire\s+body|inherit\s+framing)\b/gi,
        ''
      );
      if (WIDE_SHOT_TERMS.test(positiveRefMeta)) {
        const isCompRole =
          ctrl.role === 'composition' ||
          ctrl.role === 'framing' ||
          ctrl.role === 'composition_framing';
        conflicts.push({
          id: `conflict_ref_framing_pull_${ref.id}`,
          severity: isCompRole ? 'mandatory_warning' : 'auto_resolved',
          domain: 'reference_role',
          domainLabelEs: 'Autoridad de encuadre y referencias',
          titleEs: `Posible arrastre de encuadre amplio desde "${ref.name}" frente a ${framingSpec.shotCode}`,
          descriptionEs: `La referencia "${ref.name}" describe encuadre de cuerpo completo o plano amplio mientras la escena está bloqueada en ${framingSpec.shotCode}. El motor aísla su rol y no otorga autoridad compositiva por prioridad alta; ten en cuenta que las directivas textuales no garantizan obediencia total en modelos generativos externos.`,
          sourceA: `Referencia "${ref.name}" (rol: ${ctrl.role}, prioridad: ${ctrl.priority})`,
          sourceB: `Bloqueo de encuadre ${framingSpec.shotCode}`,
          resolutionEs:
            'Se refuerza el aislamiento de encuadre en el prompt; si el modelo externo aún hereda cuerpo completo, considera recortar la imagen de referencia.',
          appliedRuleEs:
            'APE 1.3.0: la prioridad alta de referencia nunca otorga autoridad de encuadre sobre Framing Lock y los riesgos de sesgo visual se diagnostican con transparencia.',
          resolvable: false,
        });
      }
    }
  }

  return {
    conflicts,
    suppressSceneLighting,
    suppressDnaLighting,
    suppressConflictingRefComposition,
    suppressSceneColorTerms,
    suppressFramingCustomOverride,
    suppressDnaFilmGrain,
    suppressGenericGrainNegation,
    suppressDnaFacialMicrodetails,
    appliedOverridesEs,
    suppressedInstructionsEs,
    deprioritizedRefIds,
  };
}
