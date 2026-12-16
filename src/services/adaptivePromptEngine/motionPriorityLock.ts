import {
  AnimationConfig,
  MotionChannelState,
  Project,
  Scene,
  SceneMotionPriorityConfig,
} from '../../types/project';
import { normalizeToEnglish } from './languageNormalizer';
import { SubjectIntelligenceProfile } from './subjectIntelligence';
import {
  ResolvedMotionChannelSpec,
  ResolvedMotionPrioritySpec,
} from './types';

export const MOTION_CHANNEL_STATE_OPTIONS: {
  id: MotionChannelState;
  label: string;
  englishLabel: string;
}[] = [
  { id: 'static', label: 'Estático / bloqueado', englishLabel: 'Static' },
  { id: 'subtle', label: 'Sutil', englishLabel: 'Subtle' },
  { id: 'controlled', label: 'Controlado', englishLabel: 'Controlled' },
  { id: 'dynamic', label: 'Dinámico', englishLabel: 'Dynamic' },
  { id: 'custom', label: 'Personalizado', englishLabel: 'Custom' },
];

const STATIC_SUBJECT_RX =
  /\b(standing\s+(?:completely\s+)?still|completely\s+still|remains?\s+(?:completely\s+)?still|motionless|immobile|unmoving|stationary|frozen\s+in\s+place|still\s+posture|zero\s+(?:body|subject)\s+movement|inm[oó]vil|quieto|quieta|sin\s+movimiento\s+corporal)\b/i;

const ACTIVE_SUBJECT_MOTION_RX =
  /\b(walking|running|striding|turning|gesturing|lifting|reaching|driving|flying|gliding|swimming|leaping|jumping|dancing|speaking|nodding|climbing|caminando|corriendo|girando|movi[eé]ndose|avanzando)\b/i;

const SECONDARY_MOTION_RX =
  /\b(hair|fabric|cloth|robe|robes|cloak|cape|scarf|coat|jacket|cables?|wires?|tassels?|ribbons?|straps?|accessories|mantle|hood\s+edges?|pennant|fur|feathers?|cabello|tela|t[uú]nica|capa|cables?|accesorios)\b/i;

const ENV_PARTICLE_MOTION_RX =
  /\b(dust|rain|rainfall|drizzle|snow|mist|fog|haze|steam|smoke|clouds?|wind|breeze|leaves|foliage|grass|water|waves?|ripples?|embers?|sparks?|atmospheric\s+particles?|polvo|lluvia|nieve|niebla|bruma|vapor|humo|nubes|viento|hojas|agua)\b/i;

function cleanText(v: string | undefined | null): string {
  return (v ?? '').replace(/\s+/g, ' ').trim();
}

function normEn(raw: string | undefined, labelEs: string): string {
  const cleaned = cleanText(raw);
  if (!cleaned) return '';
  return normalizeToEnglish(cleaned, labelEs).normalizedText;
}

export function createDefaultMotionPriorityConfig(
  anim?: Partial<AnimationConfig>
): SceneMotionPriorityConfig {
  const camMove = anim?.cameraMovement ?? 'static';
  const isStaticCam = camMove === 'static';
  const subjText = `${anim?.subjectMovement ?? ''}`;
  const isStaticSubj =
    !cleanText(subjText) || STATIC_SUBJECT_RX.test(subjText);
  const hasSecondary = SECONDARY_MOTION_RX.test(
    `${anim?.subjectMovement ?? ''} ${anim?.environmentalMovement ?? ''}`
  );
  const hasEnv =
    cleanText(anim?.environmentalMovement).length > 0 ||
    ENV_PARTICLE_MOTION_RX.test(`${anim?.environmentalMovement ?? ''}`);

  return {
    camera: isStaticCam ? 'static' : 'controlled',
    cameraLocked: true,
    primarySubject: isStaticSubj ? 'static' : 'controlled',
    primarySubjectLocked: isStaticSubj,
    secondarySubject: hasSecondary ? 'subtle' : 'static',
    secondarySubjectNotes: '',
    environment: hasEnv ? 'subtle' : 'static',
    structure: 'static',
    structureLocked: true,
    lighting: 'static',
    lightingLocked: true,
  };
}

/**
 * Resolves the APE 1.3.0 structured Motion Priority Lock specification from scene animation
 * settings, optional explicit motionPriority overrides, and Universal Subject Intelligence.
 *
 * Designed as a clean, model-agnostic contract shared by animation prompt generation
 * and future video model adapters.
 */
export function resolveMotionPrioritySpec(
  _project: Project,
  scene: Scene,
  subjectProfile: SubjectIntelligenceProfile,
  hasApprovedKeyframe: boolean
): ResolvedMotionPrioritySpec {
  const anim = scene.animation;
  const camId = anim.cameraMovement;
  const isStaticCamera = camId === 'static';
  const isDollyOut = camId === 'dolly_out';
  const isDollyIn = camId === 'dolly_in';

  const defaults = createDefaultMotionPriorityConfig(anim);
  const stored = anim.motionPriority;

  const subjectMoveText = normEn(anim.subjectMovement, 'Movimiento del sujeto');
  const envMoveText = normEn(anim.environmentalMovement, 'Movimiento ambiental');
  const scenePostureText = normEn(scene.subjectAction, 'Acción del sujeto');
  const secondaryNotes = normEn(
    stored?.secondarySubjectNotes,
    'Movimiento secundario (ropa/cabello/cables)'
  );

  // Infer states safely when no explicit override was set.
  // Explicit animation subjectMovement takes priority over still-frame scene.subjectAction
  // so a still pose like "standing motionless" never freezes an animated character.
  const hasExplicitAnimationMotion = subjectMoveText.length > 0;
  const inferredPrimaryStatic =
    subjectProfile.primaryCategory === 'no_subject' ||
    (hasExplicitAnimationMotion
      ? STATIC_SUBJECT_RX.test(subjectMoveText)
      : STATIC_SUBJECT_RX.test(scenePostureText) ||
        !ACTIVE_SUBJECT_MOTION_RX.test(scenePostureText));

  const cameraState: MotionChannelState =
    stored?.camera ?? (isStaticCamera ? 'static' : defaults.camera);
  const cameraLocked = stored?.cameraLocked ?? true;

  const primarySubjectState: MotionChannelState =
    stored?.primarySubject ??
    (inferredPrimaryStatic
      ? 'static'
      : anim.intensity === 'dynamic'
        ? 'dynamic'
        : anim.intensity === 'subtle'
          ? 'subtle'
          : 'controlled');
  const primarySubjectLocked =
    stored?.primarySubjectLocked ?? primarySubjectState === 'static';

  const hasSecondaryCue =
    Boolean(secondaryNotes) ||
    SECONDARY_MOTION_RX.test(`${subjectMoveText} ${envMoveText}`);
  const secondarySubjectState: MotionChannelState =
    stored?.secondarySubject ?? (hasSecondaryCue ? 'subtle' : 'static');

  const hasEnvCue =
    Boolean(envMoveText) ||
    ENV_PARTICLE_MOTION_RX.test(
      `${envMoveText} ${scene.locationAndEnvironment ?? ''}`
    );
  const environmentState: MotionChannelState =
    stored?.environment ??
    (hasEnvCue
      ? anim.intensity === 'dynamic'
        ? 'controlled'
        : 'subtle'
      : 'static');

  const structureState: MotionChannelState = stored?.structure ?? 'static';
  const structureLocked = stored?.structureLocked ?? structureState === 'static';

  const lightingState: MotionChannelState = stored?.lighting ?? 'static';
  const lightingLocked = stored?.lightingLocked ?? lightingState === 'static';

  // 1. Camera Trajectory Rule (explicit physical semantics for Dolly Out / Dolly In / Static)
  let cameraTrajectoryRuleEn: string;
  if (isDollyOut) {
    cameraTrajectoryRuleEn =
      'Camera Channel [PRIMARY MOTION — DOLLY OUT]: Execute a continuous, physically real backward camera retreat moving away from the subject along the optical axis; apparent subject scale decreases naturally solely through increasing physical camera distance and genuine environmental perspective parallax. Strictly no digital zoom-out, no focal-length cropping substitution, and no forward camera advance.';
  } else if (isDollyIn) {
    cameraTrajectoryRuleEn =
      'Camera Channel [PRIMARY MOTION — DOLLY IN]: Execute a continuous, physically real forward camera advance moving smoothly toward the subject along the optical axis; apparent subject scale increases naturally solely through decreasing physical camera distance and genuine environmental perspective parallax. Strictly no digital zoom-in, no focal-length enlargement substitution, and no backward pull-back.';
  } else if (camId === 'orbit') {
    cameraTrajectoryRuleEn =
      'Camera Channel [PRIMARY MOTION — ORBIT AROUND PARKED SUBJECT]: Execute a smooth, continuous stabilized orbital camera arc circling around the motionless focal subject with strong 3D rotational parallax; the parked subject stays anchored dead-still in fixed world-space position while exclusively the camera orbits around it.';
  } else if (isStaticCamera || cameraState === 'static') {
    cameraTrajectoryRuleEn =
      'Camera Channel [LOCKED STATIC]: Camera remains completely locked off on tripod with fixed focal length and zero unintended drift, shake, pan, or zoom; a static camera does NOT restrict independent subject or environmental motion when requested.';
  } else {
    cameraTrajectoryRuleEn = `Camera Channel [${cameraState.toUpperCase()}${cameraLocked ? ' · LOCKED TRAJECTORY' : ''}]: Follow the explicit ${camId.replace(/_/g, ' ')} physical camera trajectory smoothly with consistent lens perspective and authentic parallax; moving camera never induces unintended subject movement.`;
  }

  // 2. Primary Subject Motion Rule (strictly independent of camera motion!)
  const isCharacterFreeEnvironment =
    subjectProfile.primaryCategory === 'no_subject' ||
    subjectProfile.subjectCount === 'none' ||
    ((subjectProfile.primaryCategory === 'architecture' ||
      subjectProfile.primaryCategory === 'natural_environment' ||
      subjectProfile.primaryCategory === 'interior_environment' ||
      subjectProfile.primaryCategory === 'abstract_subject') &&
      !cleanText(scene.charactersInvolved));

  let subjectStabilityRuleEn: string;
  if (isCharacterFreeEnvironment) {
    subjectStabilityRuleEn =
      'Primary Subject Channel [NONE / CHARACTER-FREE]: No characters or living figures enter or cross the frame at any time.';
  } else if (primarySubjectState === 'static') {
    const entityTerm =
      subjectProfile.primaryCategory === 'humanoid_robot'
        ? 'humanoid robotic subject'
        : subjectProfile.primaryCategory === 'vehicle'
          ? 'vehicle'
          : subjectProfile.primaryCategory === 'product'
            ? 'focal object'
            : 'primary subject';
    const isInanimateOrSpatial =
      subjectProfile.primaryCategory === 'product' ||
      subjectProfile.primaryCategory === 'vehicle' ||
      subjectProfile.primaryCategory === 'non_humanoid_robot';
    const worldSpaceClause =
      isDollyOut || isDollyIn || !isStaticCamera
        ? isInanimateOrSpatial
          ? ` remains anchored in its exact fixed world-space position while the camera moves independently; apparent size shifts occur strictly from physical camera perspective.`
          : ` remains anchored in its exact fixed world-space position and pose while the camera moves independently; apparent size shifts occur strictly from physical camera perspective, never from subject walking, turning, or stepping.`
        : isInanimateOrSpatial
          ? ` remains completely stationary in its exact world-space position with zero unintended shifting or geometric drift.`
          : ` remains completely still in its exact world-space position and posture with zero unintended limb motion, walking, or pose drift.`;
    subjectStabilityRuleEn = `Primary Subject Channel [STATIC · WORLD-SPACE LOCKED]: The ${entityTerm}${worldSpaceClause}`;
  } else {
    const actionCue = subjectMoveText || scenePostureText || 'explicit scene action';
    subjectStabilityRuleEn = `Primary Subject Channel [${primarySubjectState.toUpperCase()}]: Perform controlled, physically grounded subject motion (${actionCue.replace(/\.+$/, '')}) independently of camera state while preserving structural/anatomical continuity.`;
  }

  // 3. Secondary Subject Motion Rule (cloth, hair, cables, cloak, accessories — explicitly allowed even when primary subject is static!)
  let secondaryMotionRuleEn: string | undefined;
  if (secondarySubjectState !== 'static' && subjectProfile.primaryCategory !== 'no_subject') {
    const detail = secondaryNotes
      ? secondaryNotes.replace(/\.+$/, '')
      : 'light natural motion of loose fabric, garments, hair, cables, or accessories reacting gently to ambient air';
    secondaryMotionRuleEn = `Secondary Subject Channel [${secondarySubjectState.toUpperCase()} — INDEPENDENT]: Allow ${detail} independently without altering primary subject posture or world-space position.`;
  }

  // 4. Environmental Motion Rule (explicitly classifies dust, rain, clouds, foliage, water, steam as physical environment motion)
  let environmentMotionRuleEn: string | undefined;
  if (environmentState !== 'static') {
    const envDetail = envMoveText
      ? envMoveText.replace(/\.+$/, '')
      : 'subtle physically grounded ambient motion of air, dust particles, mist, rain, clouds, water, or vegetation';
    environmentMotionRuleEn = `Environment Channel [${environmentState.toUpperCase()} — PHYSICAL AMBIENT MOTION]: ${envDetail}. Treat atmospheric/weather particles (dust, rain, mist, steam, clouds, water, foliage) strictly as natural physical environmental motion, never as structural morphing or artificial film overlay.`;
  } else {
    environmentMotionRuleEn =
      'Environment Channel [STATIC]: Surrounding environment remains still and undisturbed with no unrequested weather surge.';
  }

  // 5. Structure & Architecture Stability Rule
  const structureStabilityRuleEn =
    structureState === 'static' || structureLocked
      ? `Structure & Architecture Channel [STATIC · LOCKED]: All architecture, walls, terrain, solid surfaces, and static background structures remain rigid and geometrically immovable${
          hasApprovedKeyframe ? ' relative to the approved source keyframe' : ''
        } with zero structural warping, shifting, or melting.`
      : `Structure & Architecture Channel [${structureState.toUpperCase()}]: Allow only explicitly scripted mechanical or environmental structural motion while preserving solid material geometry.`;

  // 6. Lighting Stability Rule
  const lightingStabilityRuleEn =
    lightingState === 'static' || lightingLocked
      ? 'Lighting Channel [STATIC · LOCKED]: Illumination direction, exposure, color temperature, and shadow placement remain physically consistent throughout the shot with zero unintended flicker or global exposure pumping.'
      : `Lighting Channel [${lightingState.toUpperCase()}]: Allow only explicitly motivated lighting evolution while preserving shadow coherence and color continuity.`;

  const channels: ResolvedMotionChannelSpec[] = [
    {
      id: 'camera',
      labelEs: 'Cámara',
      englishLabel: 'Camera',
      state: cameraState,
      locked: cameraLocked,
      directiveEn: cameraTrajectoryRuleEn,
    },
    {
      id: 'primary_subject',
      labelEs: 'Sujeto principal',
      englishLabel: 'Primary Subject',
      state: primarySubjectState,
      locked: primarySubjectLocked,
      directiveEn: subjectStabilityRuleEn,
    },
    {
      id: 'secondary_subject',
      labelEs: 'Movimiento secundario (ropa/cabello/cables)',
      englishLabel: 'Secondary Subject Motion',
      state: secondarySubjectState,
      locked: secondarySubjectState === 'static',
      directiveEn:
        secondaryMotionRuleEn ??
        'Secondary Subject Channel [STATIC]: Keep loose garments, hair, cables, and accessories settled unless acted upon by requested airflow.',
    },
    {
      id: 'environment',
      labelEs: 'Entorno / partículas físicas',
      englishLabel: 'Environment',
      state: environmentState,
      locked: environmentState === 'static',
      directiveEn: environmentMotionRuleEn,
    },
    {
      id: 'structure',
      labelEs: 'Estructura / arquitectura',
      englishLabel: 'Structure',
      state: structureState,
      locked: structureLocked,
      directiveEn: structureStabilityRuleEn,
    },
    {
      id: 'lighting',
      labelEs: 'Iluminación',
      englishLabel: 'Lighting',
      state: lightingState,
      locked: lightingLocked,
      directiveEn: lightingStabilityRuleEn,
    },
  ];

  const summaryEs = `Cámara: ${cameraState}${isDollyOut ? ' (Dolly Out físico)' : isDollyIn ? ' (Dolly In físico)' : ''} · Sujeto: ${primarySubjectState} · Secundario: ${secondarySubjectState} · Entorno: ${environmentState} · Estructura: ${structureState} · Luz: ${lightingState}`;

  return {
    cameraMovementId: camId,
    isDollyOut,
    isDollyIn,
    isStaticCamera,
    channels,
    cameraTrajectoryRuleEn,
    subjectStabilityRuleEn,
    secondaryMotionRuleEn,
    environmentMotionRuleEn,
    structureStabilityRuleEn,
    lightingStabilityRuleEn,
    summaryEs,
  };
}

/**
 * Formats the prominent MOTION PRIORITY LOCK block placed near the top of animation prompts.
 */
export function buildMotionPriorityPromptLines(
  spec: ResolvedMotionPrioritySpec
): string[] {
  const lines: string[] = [
    `- ${spec.cameraTrajectoryRuleEn}`,
    `- ${spec.subjectStabilityRuleEn}`,
  ];
  if (spec.secondaryMotionRuleEn) {
    lines.push(`- ${spec.secondaryMotionRuleEn}`);
  }
  if (spec.environmentMotionRuleEn) {
    lines.push(`- ${spec.environmentMotionRuleEn}`);
  }
  lines.push(`- ${spec.structureStabilityRuleEn}`);
  lines.push(`- ${spec.lightingStabilityRuleEn}`);
  return lines;
}
