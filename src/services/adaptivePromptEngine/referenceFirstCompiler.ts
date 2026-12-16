import { resolveAmbianceReferencePolicy } from '../../data/ambianceTemplate';
import {
  buildTechVehicleFrontFasciaRuleEn,
  getTechVehicleStoryboardRefSceneNumber,
  isTechVehicleHeroReference,
  resolveTechVehicleSonyProductName,
} from '../../data/techVehicleTemplate';
import {
  getSceneReferenceRoleMeta,
  ResolvedFramingDefinition,
  resolveSceneCinematicEffects,
  resolveSceneReferenceControl,
} from '../../data/catalogs';
import {
  GenerativeModelProfileId,
  Project,
  Scene,
  SceneReferenceRole,
  VisualReference,
} from '../../types/project';
import { normalizeToEnglish } from './languageNormalizer';
import { detectReferenceSourceFramingFromMetadata } from './referenceDescriptionParser';
import { parseCoordinatedConstraintClauses } from './semanticCompressor';
import {
  classifyFilmGrainDirective,
  hasExplicitCharacterAbsenceDirective,
  isExplicitCharacterAbsenceValue,
} from './semanticSafety';
import { SubjectIntelligenceProfile } from './subjectIntelligence';
import {
  LanguageNormalizationMapping,
  LanguageNormalizationWarning,
  ResolvedMorphologicalContinuity,
} from './types';

export interface ReferenceFirstInput {
  project: Project;
  scene: Scene;
  orderedRefs: VisualReference[];
  framingSpec: ResolvedFramingDefinition;
  subjectProfile?: SubjectIntelligenceProfile;
  morphologicalContinuity: ResolvedMorphologicalContinuity;
  isNonPhotographic: boolean;
  modelProfile?: GenerativeModelProfileId;
}

export interface ReferenceFirstOutput {
  prompt: string;
  normalizationMappings: LanguageNormalizationMapping[];
  normalizationWarnings: LanguageNormalizationWarning[];
  practicalHintsEs: string[];
}

const ASPECT_ORIENTATION_EN: Record<string, string> = {
  '9:16': 'Vertical 9:16',
  '4:5': 'Vertical 4:5',
  '16:9': 'Widescreen 16:9',
  '2.39:1': 'Anamorphic 2.39:1',
  '1:1': 'Square 1:1',
};

const SHOT_LABEL_SHORT_EN: Record<string, string> = {
  extreme_close_up: 'extreme close-up',
  close_up: 'close-up',
  medium_close_up: 'medium close-up',
  medium_shot: 'medium shot',
  medium_wide: 'medium wide shot',
  full_shot: 'full shot',
  wide_shot: 'wide shot',
  extreme_wide: 'extreme wide shot',
};

function clean(value: string | undefined | null): string {
  return (value ?? '').replace(/\s+/g, ' ').trim();
}

function stripPeriod(value: string): string {
  return value.trim().replace(/[.!?;,\s]+$/, '').trim();
}

function ensureSentence(value: string): string {
  const s = stripPeriod(value);
  if (!s) return '';
  return `${s[0].toUpperCase()}${s.slice(1)}.`;
}

function dedupeParenthetical(value: string): string {
  return value
    .replace(/\b([A-Za-z][A-Za-z0-9\s-]{2,28})\s*\(\1\)/gi, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function isAbsenceText(value: string): boolean {
  const cleaned = clean(value);
  if (!cleaned) return false;
  return (
    isExplicitCharacterAbsenceValue(cleaned) ||
    hasExplicitCharacterAbsenceDirective(cleaned) ||
    /^(?:none|ninguno|ninguna|no\s+characters?|no\s+people|no\s+humans?|sin\s+personajes?|sin\s+personas?)\s*(?:[-—–:,.(]|$)/i.test(
      cleaned
    ) ||
    /\b(?:completely\s+uninhabited|uninhabited\s+(?:environment|landscape|valley|place|desert|sanctuary|atmospheric|ambiance|shot|scene|space|setting|architectural|world)|no\s+human\s+activity|sin\s+actividad\s+humana)\b/i.test(
      cleaned
    )
  );
}

function padRef(num: number): string {
  return String(num).padStart(2, '0');
}

function buildCompactCropPhrase(
  framingSpec: ResolvedFramingDefinition,
  subjectProfile: SubjectIntelligenceProfile | undefined,
  customLowerCropEn: string
): string {
  if (customLowerCropEn) {
    const cleanedCrop = stripPeriod(customLowerCropEn)
      .replace(/^crop\s+/i, 'cropped ')
      .trim();
    if (/^(?:cropped|cut|framed|ending|terminating)\b/i.test(cleanedCrop)) {
      return `${cleanedCrop[0].toLowerCase()}${cleanedCrop.slice(1)}`;
    }
    return `cropped cleanly at ${cleanedCrop.toLowerCase()}`;
  }

  const term = subjectProfile?.framingTerminology ?? 'neutral';
  const shot = framingSpec.shotSize;

  if (term === 'environment_architecture' || term === 'abstract') {
    if (shot === 'extreme_wide' || shot === 'wide_shot') {
      return 'broad spatial view prioritizing architectural depth and environmental scale';
    }
    if (shot === 'close_up' || shot === 'extreme_close_up') {
      return 'tightly focused on the key structural or surface detail';
    }
    return 'balanced spatial composition with clear foreground-to-background depth';
  }

  if (term === 'object_vehicle' || term === 'neutral') {
    if (shot === 'extreme_close_up') return 'ultra-tight macro framing isolating a key surface detail';
    if (shot === 'close_up') return 'tightly framed around the focal subject with minimal margin';
    if (shot === 'medium_close_up' || shot === 'medium_shot') {
      return 'framed cleanly around the focal subject at mid-distance with surrounding context legible';
    }
    if (shot === 'full_shot' || shot === 'medium_wide') {
      return 'showing the complete focal subject clearly in its immediate setting';
    }
    return 'wide view placing the focal subject cleanly within the broader environment';
  }

  if (term === 'animal_creature') {
    if (shot === 'extreme_close_up') return 'ultra-tight crop isolating a single anatomical or surface detail';
    if (shot === 'close_up') return 'tightly framed on the head, gaze, and upper neck';
    if (shot === 'medium_close_up' || shot === 'medium_shot') {
      return 'framed on the head and upper body, keeping lower limbs outside the frame';
    }
    if (shot === 'full_shot' || shot === 'medium_wide') {
      return 'showing the full body silhouette grounded in its natural setting';
    }
    return 'wide view integrating the subject into the surrounding habitat';
  }

  const isMech = term === 'humanoid_mechanical';
  switch (shot) {
    case 'extreme_close_up':
      return isMech
        ? 'ultra-tight crop isolating a single optic or faceplate detail'
        : 'ultra-tight crop isolating a single facial or mask detail';
    case 'close_up':
      return isMech
        ? 'framed tightly from just above the head unit to immediately below the upper shoulders (lower torso and legs outside the frame)'
        : 'framed tightly on the head and upper shoulders (torso and waist outside the frame)';
    case 'medium_close_up':
      return isMech
        ? 'framed from above the head unit down to the upper chest chassis (lower chassis outside the frame)'
        : 'framed from above the head down to the upper chest (waist and lower body outside the frame)';
    case 'medium_shot':
      return isMech
        ? 'framed from above the head unit down to mid-chassis/waist (lower legs outside the frame)'
        : 'framed from above the head down to waist level (lower body outside the frame)';
    case 'medium_wide':
      return 'framed from head down to mid-leg with clear surrounding context';
    case 'full_shot':
      return 'showing the complete subject from top to ground level within the scene';
    case 'wide_shot':
    case 'extreme_wide':
    default:
      return 'wide environmental composition showing the subject at smaller scale within the full setting';
  }
}

function buildCompactFramingExclusions(
  framingSpec: ResolvedFramingDefinition,
  subjectProfile: SubjectIntelligenceProfile | undefined
): string[] {
  if (!framingSpec.enabled) return [];
  const term = subjectProfile?.framingTerminology ?? 'neutral';
  const shot = framingSpec.shotSize;

  if (term === 'environment_architecture' || term === 'abstract') {
    return [];
  }
  if (term === 'object_vehicle' || term === 'neutral') {
    if (shot === 'close_up' || shot === 'extreme_close_up') {
      return ['no distant wide pull-back'];
    }
    return [];
  }

  if (shot === 'extreme_close_up' || shot === 'close_up') {
    return ['no full-body framing', 'no wide pull-back'];
  }
  if (shot === 'medium_close_up' || shot === 'medium_shot') {
    return ['no full-body framing', 'no wide pull-back'];
  }
  return [];
}

function roleToConcisePurpose(
  role: SceneReferenceRole,
  morphMode: ResolvedMorphologicalContinuity['effectiveMode']
): string {
  switch (role) {
    case 'character_identity':
      if (morphMode === 'morphological_family' || morphMode === 'design_family') {
        return 'shared morphological family and proportions (generate a distinct new individual without cloning)';
      }
      return 'exact subject identity, morphology, and proportions';
    case 'character_design_language':
      return 'shared morphological family and design language (generate a distinct new individual without cloning)';
    case 'mask_object_design':
      return 'exact object/mask geometry and surface design';
    case 'costume_accessories':
      return 'garment and accessory design';
    case 'materials_textures':
      return 'surface materials and weathering';
    case 'architectural':
      return 'architectural environment and spatial structure';
    case 'lighting':
      return 'lighting direction and tonal contrast';
    case 'atmosphere':
      return 'atmospheric density and mood';
    case 'lighting_atmosphere':
      return 'lighting and atmospheric mood';
    case 'color_palette':
      return 'color palette and chromatic balance';
    case 'composition':
    case 'framing':
    case 'composition_framing':
      return 'compositional layout and framing';
    case 'pose':
      return 'subject posture and silhouette';
    case 'visual_continuity':
      return 'visual continuity with approved frames';
    case 'aesthetic':
    default:
      return 'visual style and tonal finish';
  }
}

function joinRefLabels(labels: string[]): string {
  if (labels.length <= 1) return labels[0] ?? '';
  if (labels.length === 2) return `${labels[0]} and ${labels[1]}`;
  return `${labels.slice(0, -1).join(', ')}, and ${labels[labels.length - 1]}`;
}

/**
 * Reference First Compiler (UAA-002 Phase 1 Experimental Mode).
 *
 * Treats attached visual references as the primary source of visual appearance and
 * morphology, anchoring them in the opening sentence and keeping the rest of the
 * prompt concise (~95–155 words), natural, and free of competing boilerplate.
 */
export function compileReferenceFirstPrompt(
  input: ReferenceFirstInput
): ReferenceFirstOutput {
  const {
    project,
    scene,
    orderedRefs,
    framingSpec,
    subjectProfile,
    morphologicalContinuity,
    isNonPhotographic,
    modelProfile,
  } = input;

  const sceneEffects = resolveSceneCinematicEffects(scene);
  const filmGrainEnabled = sceneEffects.filmGrain.enabled;

  const normalizationMappings: LanguageNormalizationMapping[] = [];
  const normalizationWarnings: LanguageNormalizationWarning[] = [];
  const practicalHintsEs: string[] = [];

  const norm = (raw: string | undefined | null, labelEs: string): string => {
    const cleaned = clean(raw);
    if (!cleaned) return '';
    const res = normalizeToEnglish(cleaned, labelEs);
    normalizationMappings.push(...res.mappings);
    if (res.warning) normalizationWarnings.push(res.warning);
    return dedupeParenthetical(clean(res.normalizedText));
  };

  // Detect practical visual conditioning hints (honest pixel-level guidance)
  const isTightShot =
    framingSpec.shotSize === 'extreme_close_up' ||
    framingSpec.shotSize === 'close_up' ||
    framingSpec.shotSize === 'medium_close_up' ||
    framingSpec.shotSize === 'medium_shot';

  let hasStudioTurnaroundRef = false;
  let hasUncroppedWideRefInTightShot = false;
  let hasPrimarySubjectRef = false;
  let hasEnvironmentRef = false;
  let hasMaterialRef = false;

  // 1. IMMEDIATE REFERENCE ANCHOR (Block 1 — appears at 0% of prompt when refs exist)
  // Group references that share the exact same role (and have no custom instructions)
  // so Reference 01 and Reference 04 don't repeat the same boilerplate phrase twice.
  const groupedRoleEntries: { key: string; labels: string[]; purpose: string }[] = [];
  const groupIndexByKey = new Map<string, number>();

  orderedRefs.forEach((ref, idx) => {
    const num = padRef(idx + 1);
    const control = resolveSceneReferenceControl(scene, ref);
    const sourceFraming = detectReferenceSourceFramingFromMetadata(ref, control);

    if (
      control.role === 'character_identity' ||
      control.role === 'mask_object_design' ||
      control.role === 'character_design_language'
    ) {
      hasPrimarySubjectRef = true;
    }
    if (control.role === 'architectural') hasEnvironmentRef = true;
    if (control.role === 'materials_textures') hasMaterialRef = true;

    const descRaw = `${ref.name} ${ref.description ?? ''}`;
    if (
      sourceFraming === 'turnaround' ||
      /\b(turnaround|plain\s+white|studio\s+background|fondo\s+blanco)\b/i.test(descRaw)
    ) {
      hasStudioTurnaroundRef = true;
    }
    if (
      isTightShot &&
      !ref.derivedFromReferenceId &&
      (sourceFraming === 'full_body' || sourceFraming === 'turnaround' || sourceFraming === 'wide_shot')
    ) {
      hasUncroppedWideRefInTightShot = true;
    }

    const customNoteEn = norm(control.instructions, `Instrucción de referencia ${num}`);
    const refLabel = `Reference ${num}`;

    if (customNoteEn) {
      groupedRoleEntries.push({
        key: `custom_${num}`,
        labels: [refLabel],
        purpose: stripPeriod(customNoteEn),
      });
    } else {
      const roleMeta = getSceneReferenceRoleMeta(control.role);
      const purpose =
        roleToConcisePurpose(control.role, morphologicalContinuity.effectiveMode) ||
        roleMeta.englishLabel.toLowerCase();
      const existingIdx = groupIndexByKey.get(control.role);
      if (existingIdx !== undefined) {
        groupedRoleEntries[existingIdx].labels.push(refLabel);
      } else {
        groupIndexByKey.set(control.role, groupedRoleEntries.length);
        groupedRoleEntries.push({
          key: control.role,
          labels: [refLabel],
          purpose,
        });
      }
    }
  });

  if (orderedRefs.length > 3) {
    practicalHintsEs.push(
      `Hay ${orderedRefs.length} referencias activas. En generadores externos, usar 1–2 referencias clave suele dar mayor fidelidad morfológica y mejor respeto al encuadre.`
    );
  }
  if (hasUncroppedWideRefInTightShot) {
    practicalHintsEs.push(
      'Detectamos una referencia de cuerpo entero o turnaround en un plano cerrado/medio sin recortar. Recórtala en «Preparación de referencias» para evitar que el modelo copie el cuerpo entero o el fondo de estudio.'
    );
  }

  const isAmbianceProject = project.productionType === 'ambiance';
  const isTechVehicleProject = project.productionType === 'tech_vehicle';
  const ambianceRefPolicy = isAmbianceProject
    ? resolveAmbianceReferencePolicy(scene.number)
    : null;
  const isAmbianceReferenceSceneZero = ambianceRefPolicy === 'exact_clone';
  const hasExplicitCompositionRef = orderedRefs.some((r) => {
    const role = resolveSceneReferenceControl(scene, r).role;
    return role === 'composition' || role === 'framing' || role === 'composition_framing';
  });

  let referenceParagraph = '';
  let hasApprovedTechVehicleHero = false;
  const techVehicleCorpus = isTechVehicleProject
    ? [
        project.name,
        project.description,
        project.creativeConcept,
        scene.name,
        scene.narrativeDescription,
        scene.subjectAction,
        scene.composition,
        ...orderedRefs.map((r) => `${r.name} ${r.description}`),
      ].join(' ')
    : '';
  const isTechFreeConcept = isTechVehicleProject && project.techVehicleMode === 'free_concept';
  const resolvedTechSubtype = (() => {
    if (!isTechVehicleProject) return null;
    if (project.vehicleSubtype === 'random') {
      return project.techVehicleConcept?.resolvedSubtype ?? 'motorcycle';
    }
    if (
      project.vehicleSubtype === 'motorcycle' ||
      project.vehicleSubtype === 'car' ||
      project.vehicleSubtype === 'rover' ||
      project.vehicleSubtype === 'hyper_pod' ||
      project.vehicleSubtype === 'flying_craft'
    ) {
      return project.vehicleSubtype;
    }
    if (
      /\b(moto|motocicleta|motorcycle|motorbike|bike|sportbike|superbike|cafe\s*racer|fairing|carenado|manillar|horquilla|fork|swingarm|saddle)\b/i.test(
        techVehicleCorpus
      )
    ) {
      return 'motorcycle';
    }
    if (
      /\b(auto|carro|coche|car|coupe|supercar|sedan|wedge|splitter|volante|cockpit|cabin|windshield|hood|cap[oó])\b/i.test(
        techVehicleCorpus
      )
    ) {
      return 'car';
    }
    return null;
  })();

  const isTechMoto = isTechVehicleProject && resolvedTechSubtype === 'motorcycle';
  const isTechCar = isTechVehicleProject && resolvedTechSubtype === 'car';
  const isTechRover = isTechVehicleProject && resolvedTechSubtype === 'rover';
  const isTechHyperPod = isTechVehicleProject && resolvedTechSubtype === 'hyper_pod';
  const isTechFlyingCraft = isTechVehicleProject && resolvedTechSubtype === 'flying_craft';

  const techHangarPhrase =
    'completely empty clean bright white industrial R&D workshop hangar (ZERO other vehicles, trucks, or vans anywhere in the background) with painted white paneled walls, steel columns, glossy light-gray epoxy floor, faint yellow safety floor stripe, green exit sign, and overhead linear LED bay lights';

  const techSubtypeLabelEn = isTechCar
    ? 'interceptor concept car'
    : isTechRover
      ? 'armored futuristic tactical rover'
      : isTechHyperPod
        ? 'orbital monocoque hyper-pod'
        : isTechFlyingCraft
          ? 'industrial VTOL flying craft'
          : isTechMoto
            ? 'experimental prototype motorcycle'
            : 'experimental futuristic vehicle';

  const buildFreeConceptLeadParagraph = (productLabel?: string | null): string => {
    const concept = project.techVehicleConcept;
    const fp = project.techVehicleFusionProfile ?? null;
    const productFusionClause = productLabel
      ? fp
        ? `, clad 100% in ${productLabel}’s predominant color palette (${fp.productDominantColorEn}), surface materials (${fp.productMaterialsEn}), signature hardware motifs (${fp.productHardwareMotifsEn}), and crisp embossed ${fp.productBrandMark || 'SONY'} markings`
        : `, clad 100% in ${productLabel}’s predominant color palette, surface finishes, acoustic vents, tactile controls, and embossed brand typography`
      : '';
    if (concept) {
      const liveryClause = productLabel && fp
        ? `clad in ${fp.productDominantColorEn} and ${fp.productMaterialsEn} panels featuring ${fp.productHardwareMotifsEn} and crisp ${fp.productBrandMark || 'SONY'} prototype markings`
        : `clad in ${concept.armorPanelsAndLiveryEn}`;
      return `Hyper-realistic industrial R&D editorial photograph of an original futuristic ${techSubtypeLabelEn} (${concept.codename})${productFusionClause}: ${concept.chassisArchitectureEn}; ${liveryClause}; combined with intricate exposed mechanical engineering featuring ${concept.exposedMechanicsEn}; supported by ${concept.propulsionOrWheelsEn}; equipped with ${concept.cockpitControlsEn} — the SOLE prototype standing completely alone inside a ${techHangarPhrase}.`;
    }
    return `Hyper-realistic industrial R&D editorial photograph of an original futuristic ${techSubtypeLabelEn}${productFusionClause}: radical Neo-Tokyo / Syd Mead industrial prototype combining bolted matte composite armor shells with realistic workshop patina, exposed braided hydraulic hoses, bundled wiring harnesses, CNC machined linkages, recessed tactile controls, and micro-OLED telemetry displays — the SOLE prototype standing completely alone inside a ${techHangarPhrase}.`;
  };

  if (groupedRoleEntries.length > 0) {
    const refLabels = orderedRefs.map((_, idx) => `Reference ${padRef(idx + 1)}`);
    if (isAmbianceReferenceSceneZero) {
      referenceParagraph = `Use ${joinRefLabels(refLabels)} as the exact visual anchor — faithfully preserve the original reference image’s framing, composition, focal subject, lighting, and atmosphere as Scene 00.`;
    } else if (isTechVehicleProject && !hasExplicitCompositionRef) {
      const heroIdx = orderedRefs.findIndex((r) => isTechVehicleHeroReference(r));
      const storyboardDetailEntries = orderedRefs
        .map((r, idx) => ({
          idx,
          label: `Reference ${padRef(idx + 1)}`,
          sceneNum: getTechVehicleStoryboardRefSceneNumber(r),
        }))
        .filter(
          (entry): entry is { idx: number; label: string; sceneNum: number } =>
            entry.idx !== heroIdx && entry.sceneNum !== null && entry.sceneNum !== 1
        );
      const storyboardDetailIdxSet = new Set(storyboardDetailEntries.map((e) => e.idx));

      const explicitSonyIdx = orderedRefs.findIndex(
        (r, idx) => idx !== heroIdx && !storyboardDetailIdxSet.has(idx) && r.category === 'tech_props'
      );
      const sonyIdx =
        explicitSonyIdx >= 0
          ? explicitSonyIdx
          : orderedRefs.findIndex(
              (r, idx) =>
                idx !== heroIdx &&
                !storyboardDetailIdxSet.has(idx) &&
                r.category !== 'approved_scenes' &&
                /sony|producto|aud[ií]fonos|walkman|cd|hardware|product/i.test(`${r.name} ${r.description}`)
            );

      if (heroIdx >= 0 || storyboardDetailEntries.length > 0) {
        hasApprovedTechVehicleHero = true;
        const heroLabel = heroIdx >= 0 ? `Reference ${padRef(heroIdx + 1)}` : null;
        const sonyLabel = sonyIdx >= 0 ? `Reference ${padRef(sonyIdx + 1)}` : null;
        const fusionProfile = project.techVehicleFusionProfile ?? null;
        const fusionColorClause = fusionProfile?.productDominantColorEn
          ? ` in the exact predominant product color palette (${fusionProfile.productDominantColorEn})`
          : '';
        const cockpitStoryboardRefs = storyboardDetailEntries.filter(
          (e) => e.sceneNum === 4 || e.sceneNum === 5 || (!isTechMoto && e.sceneNum === 6)
        );
        const exteriorStoryboardRefs = storyboardDetailEntries.filter(
          (e) => e.sceneNum !== 4 && e.sceneNum !== 5 && (isTechMoto || e.sceneNum !== 6)
        );
        const extraLabels = orderedRefs
          .map((_, idx) =>
            idx !== heroIdx && idx !== sonyIdx && !storyboardDetailIdxSet.has(idx)
              ? `Reference ${padRef(idx + 1)}`
              : ''
          )
          .filter(Boolean);
        const extraClause =
          extraLabels.length > 0
            ? `, supplemented by ${joinRefLabels(extraLabels)} for additional mechanical consistency`
            : '';

        const conceptTag = project.techVehicleConcept?.codename
          ? ` (${project.techVehicleConcept.codename})`
          : '';
        const heroAllowsOpenMechanics = Boolean(
          project.techVehicleVariationMode === 'creative_variation' ||
            isTechFreeConcept ||
            fusionProfile?.hasExposedMechanics
        );
        const vehicleNoun = isTechCar
          ? heroAllowsOpenMechanics
            ? `hi-tech Sony concept car${conceptTag}`
            : `100% enclosed hi-tech Sony concept car${conceptTag}`
          : isTechRover
            ? `hi-tech armored futuristic tactical rover${conceptTag}`
            : isTechHyperPod
              ? `hi-tech monocoque orbital hyper-pod${conceptTag}`
              : isTechFlyingCraft
                ? `hi-tech industrial VTOL flying craft${conceptTag}`
                : isTechMoto
                  ? heroAllowsOpenMechanics
                    ? `hi-tech Sony concept motorcycle${conceptTag}`
                    : `100% enclosed hi-tech Sony concept motorcycle${conceptTag}`
                  : heroAllowsOpenMechanics
                    ? `hi-tech Sony concept vehicle${conceptTag}`
                    : `100% enclosed hi-tech Sony concept vehicle${conceptTag}`;
        const steeringNoun = isTechCar
          ? 'yoke steering wheel, paddle shifters, and cabin binnacle'
          : isTechRover
            ? 'twin-grip tactical yoke steering, armored switch deck, and roll-cage binnacle'
            : isTechHyperPod
              ? 'sculpted dual-grip yoke steering and cantilevered cockpit binnacle'
              : isTechFlyingCraft
                ? 'CNC ergonomic flight stick, throttle quadrant, and armored avionics canopy'
                : 'clip-on handlebars, switchgear pods, CNC brake levers, and upper cowl';

        const hangarPhrase =
          'completely empty clean bright white industrial R&D workshop hangar (ZERO other vehicles in the background) with painted white paneled walls, steel columns, glossy light-gray epoxy floor, faint yellow safety stripe, green exit sign, and overhead linear LED bay lights';

        const heroRefTag = heroLabel ?? joinRefLabels(refLabels);
        const strictHeroWheelLock = `STRICT PIXEL-FAITHFUL COMPONENT CONTINUITY WITH ${heroRefTag}: reproduce the EXACT front and rear wheel types (keep open spoked/exposed wheels OPEN and shrouded wheels SHROUDED strictly as visible in ${heroRefTag}), swingarm, chain/drive, shock absorber, rear subframe/tail structure, fairing seams, vents, color blocking, and brand placement — NEVER invent, add, enclose, or transfer wheel shrouds, covers, or speaker hubs onto a wheel or section that does not have them in ${heroRefTag}`;

        const sceneMacroMeta = `${scene.name} ${scene.narrativeDescription} ${scene.customDirectionBrief ?? ''}`;
        const isIsolatedMotoRearShockMacro =
          isTechMoto &&
          (scene.shotSize === 'extreme_close_up' || scene.number === 6) &&
          /\b(amortiguador|monoshock|mono-shock|coilover|rear\s+(?:wheel\s+)?shock|suspension\s+coil|shock\s+absorber)\b/i.test(
            sceneMacroMeta
          ) &&
          scene.number !== 4 &&
          scene.number !== 5;
        const isIsolatedMotoBrakeMacro =
          isTechMoto &&
          !isIsolatedMotoRearShockMacro &&
          (scene.shotSize === 'extreme_close_up' || scene.number === 6) &&
          /\b(freno|brake\s*lever|brake\s*caliper|master\s*cylinder|hydraulic\s*brake|manubrio|handlebar)\b/i.test(
            sceneMacroMeta
          ) &&
          scene.number !== 4 &&
          scene.number !== 5 &&
          !/\b(tank\s+control\s+console|recessed\s+sony\s+tank\s+control\s+console)\b/i.test(
            scene.narrativeDescription
          );
        const isIsolatedCarSteeringMacro =
          isTechCar &&
          (scene.shotSize === 'extreme_close_up' || scene.number === 6) &&
          /\b(volante|steering\s+wheel|yoke\s+steering)\b/i.test(sceneMacroMeta) &&
          scene.number !== 4 &&
          scene.number !== 5 &&
          !/\b(recessed\s+sony\s+automotive\s+center\s+console|both\s+the\s+recessed\s+sony\s+tactile\s+center\s+console)\b/i.test(
            scene.narrativeDescription
          );

        if (isIsolatedMotoRearShockMacro) {
          const shockAnchorLabels = joinRefLabels([
            ...(heroLabel ? [heroLabel] : []),
            ...exteriorStoryboardRefs.map((e) => e.label),
          ]);
          const sonyClause = sonyLabel
            ? `, paired with ${sonyLabel} for exact metallic/matte surface textures, anodized coil accents, and predominant product colors${fusionColorClause}`
            : fusionColorClause
              ? `, maintaining the exact predominant product color palette${fusionColorClause}`
              : '';
          referenceParagraph = `Hyper-realistic macro mechanical continuity: shoot an EXTREME CLOSE-UP (100mm macro, shallow depth of field f/2.0) isolating the motorcycle’s exposed rear wheel coilover monoshock absorber in razor-sharp foreground focus — heavy-duty metallic anodized helical suspension coil spring, CNC-machined threaded preload adjustment collars and knurled lock rings, precision hydraulic damper body and polished piston shaft, forged billet upper and lower clevis mounts with hex socket pivot bolts, braided hydraulic line, and bolted matte-black billet rear swingarm linkage matching the exact rear suspension engineering and finishes of ${shockAnchorLabels || heroRefTag}${sonyClause}${extraClause}. Fill ~75% of the vertical 9:16 frame tightly with the rear shock absorber and swingarm pivot hardware along a bold diagonal while keeping the wide rear tire shoulder, solid rear wheel hub, under-tail exhaust tip, and ${hangarPhrase} softly blurred out of focus in creamy background bokeh — NEVER pull back to show the whole motorcycle or fuel tank console.`;
        } else if (isIsolatedMotoBrakeMacro) {
          const brakeAnchorLabels = joinRefLabels([
            ...cockpitStoryboardRefs.map((e) => e.label),
            ...(heroLabel ? [heroLabel] : []),
            ...exteriorStoryboardRefs.map((e) => e.label),
          ]);
          const sonyClause = sonyLabel
            ? `, paired with ${sonyLabel} for exact metallic/matte surface textures, anodized accents, and predominant product colors${fusionColorClause}`
            : fusionColorClause
              ? `, maintaining the exact predominant product color palette${fusionColorClause}`
              : '';
          referenceParagraph = `Hyper-realistic macro hardware continuity: shoot an EXTREME CLOSE-UP (100mm macro, shallow depth of field f/2.0) isolating the motorcycle’s hydraulic front brake assembly in razor-sharp foreground focus — matte-black hydraulic brake master cylinder and rectangular fluid reservoir with lid screws and embossed technical markings, sculpted CNC hydraulic brake lever sweeping diagonally across the foreground, anodized metallic pivot pin and reach adjuster, banjo hydraulic brake hose fitting, and adjacent matte switchgear housing matching the exact engineering and finishes of ${brakeAnchorLabels || heroRefTag}${sonyClause}${extraClause}. Fill ~75% of the vertical 9:16 frame tightly with the brake hardware while keeping any edge of the Sony tank console softly blurred out of focus in the upper background bokeh (or cropped strictly out of frame) ahead of the ${hangarPhrase} — NEVER pull back to show the full handlebar/tank console as the sharp focal subject.`;
        } else if (isIsolatedCarSteeringMacro) {
          const steeringAnchorLabels = joinRefLabels([
            ...cockpitStoryboardRefs.map((e) => e.label),
            ...(heroLabel ? [heroLabel] : []),
            ...exteriorStoryboardRefs.map((e) => e.label),
          ]);
          const sonyClause = sonyLabel
            ? `, paired with ${sonyLabel} for exact metallic/matte textures, knurled dial detailing, and predominant product colors${fusionColorClause}`
            : fusionColorClause
              ? `, maintaining the exact predominant product color palette${fusionColorClause}`
              : '';
          referenceParagraph = `Hyper-realistic macro steering continuity: shoot an EXTREME CLOSE-UP (100mm macro, shallow depth of field f/2.0) isolating the concept car’s futuristic sculpted yoke steering wheel in razor-sharp foreground focus — stitched dark Alcantara and matte-polymer grip rim, knurled metallic Sony-inspired thumb rotary encoder, anodized CNC paddle shifter, micro-tactile switchgear, and brushed metallic spoke trim matching the exact design and finishes of ${steeringAnchorLabels || heroRefTag}${sonyClause}${extraClause}. Fill ~75% of the vertical 9:16 frame tightly with the steering wheel hardware while keeping the wider dashboard and Sony center console softly blurred out of focus in the background bokeh (or cropped strictly out of frame) ahead of the darkened cockpit glass and ${hangarPhrase} — NEVER pull back to reveal the center console or full cabin as the sharp focal subject.`;
        } else if (cockpitStoryboardRefs.length > 0) {
          const cockpitLabels = joinRefLabels(cockpitStoryboardRefs.map((e) => e.label));
          const heroClause = heroLabel
            ? ` and ${heroLabel} as the approved 9:16 Hero exterior bodywork and bright white R&D hangar anchor`
            : '';
          const sonyClause = sonyLabel
            ? `, paired with ${sonyLabel} for exact product colors, material textures, and metallic typography${fusionColorClause}`
            : '';
          referenceParagraph = `Hyper-realistic Storyboard cockpit continuity: lock 100% of the exact physical Sony control console from ${cockpitLabels} (preserve the identical machined knurled rotary knobs, grooved tactile sliders, illuminated micro-OLED telemetry screen, engraved button layout, embossed metallic SONY wordmark, and matching ${steeringNoun} — NEVER omit or simplify this Sony console into a blank surface)${heroClause}${sonyClause}${extraClause}. Photograph this exact same ${vehicleNoun} inside the same ${hangarPhrase} from THIS scene’s dramatic off-axis editorial camera angle and framing.`;
        } else if (exteriorStoryboardRefs.length > 0) {
          const extLabels = joinRefLabels(exteriorStoryboardRefs.map((e) => e.label));
          const heroClause = heroLabel
            ? `use ${heroLabel} as the approved 9:16 Hero fused ${vehicleNoun} anchor combined with ${extLabels} for exact Storyboard panel-seam, lighting-blade, and mechanical continuity`
            : `use ${extLabels} as the approved Storyboard ${vehicleNoun} continuity anchor`;
          const sonyClause = sonyLabel
            ? `, paired with ${sonyLabel} for crisp hardware finishes, acoustic vents, and brand markings${fusionColorClause}`
            : '';
          referenceParagraph = `Hyper-realistic Storyboard editorial continuity: ${heroClause}${sonyClause}${extraClause}. ${strictHeroWheelLock}. Preserve this exact prototype vehicle inside the same ${hangarPhrase} while shooting strictly from THIS scene’s bold dramatic editorial angle and framing rather than repeating the previous shot.`;
        } else if (heroLabel && sonyLabel) {
          referenceParagraph = `Hyper-realistic automotive editorial continuity: use ${heroLabel} as the approved 9:16 Hero fused ${vehicleNoun} anchor (preserve this exact custom vehicle’s bodywork, silhouette, proportions, predominant product colors${fusionColorClause}, finishes, exposed cabling/mechanics, markings, and ${hangarPhrase}), paired with ${sonyLabel} for crisp Sony industrial hardware details, recessed tactile console controls, acoustic grilles, and metallic SONY typography${extraClause}. ${strictHeroWheelLock} — photograph this exact same physical vehicle from THIS scene’s bold dramatic editorial angle and framing rather than repeating the wide hero shot.`;
        } else {
          referenceParagraph = `Hyper-realistic automotive editorial continuity: use ${heroLabel ?? joinRefLabels(refLabels)} as the approved 9:16 Hero fused ${vehicleNoun} anchor${extraClause}. ${strictHeroWheelLock} — preserve this exact custom vehicle’s bodywork, chassis, finishes${fusionColorClause}, markings, and ${hangarPhrase} while photographing it from THIS scene’s bold dramatic editorial angle and framing rather than repeating the wide hero shot.`;
        }
      } else if (isTechFreeConcept) {
        // Free Invention mode with optional Product ref attached (no donor vehicle reference)
        const productLabel = sonyIdx >= 0 ? `Reference ${padRef(sonyIdx + 1)}` : refLabels[0];
        referenceParagraph = buildFreeConceptLeadParagraph(productLabel);
      } else {
        const vehicleIdx = orderedRefs.findIndex(
          (r, idx) =>
            idx !== sonyIdx &&
            (/veh[ií]culo|auto|moto|car|bike|rover|nave|craft|donor/i.test(`${r.name} ${r.description}`) ||
              r.category === 'master')
        );
        const resolvedVehicleIdx =
          vehicleIdx >= 0 ? vehicleIdx : sonyIdx === 0 && orderedRefs.length > 1 ? 1 : 0;
        const resolvedSonyIdx =
          sonyIdx >= 0 && sonyIdx !== resolvedVehicleIdx
            ? sonyIdx
            : orderedRefs.length > 1
              ? resolvedVehicleIdx === 0
                ? 1
                : 0
              : -1;

        const isProductOnlyRef = sonyIdx >= 0 && vehicleIdx === -1 && orderedRefs.length === 1;
        const fp = project.techVehicleFusionProfile ?? null;
        const variation = project.techVehicleVariation ?? null;
        const isCreativeVariation = project.techVehicleVariationMode === 'creative_variation';
        const isSubtleVariation = project.techVehicleVariationMode === 'subtle_variation';
        const hasFrontWheelEarcup = Boolean(project.techVehicleFrontWheelEarcup);
        const rawCustomFusionNote = clean(project.techVehicleCustomFusionNote);
        const customFusionNoteEn = rawCustomFusionNote
          ? stripPeriod(norm(rawCustomFusionNote, 'Detalle específico de integración'))
          : '';
        const customFusionClause = customFusionNoteEn
          ? ` CUSTOM INTEGRATION DIRECTIVE: ${customFusionNoteEn}.`
          : '';

        const buildFrontWheelEarcupClause = (productRefLabel: string, brand: string): string =>
          hasFrontWheelEarcup
            ? ` SIGNATURE FRONT WHEEL EARCUP SHROUD: cover and enclose the FRONT WHEEL hub/disc with a custom-scaled industrial aerodynamic fairing physically sculpted directly from ONE OF THE HEADPHONE EARCUPS of ${productRefLabel} — reproducing its exact circular metallic/polymer earcup casing, perforated acoustic speaker grille, colored foam/elastomer outer rim ring, and crisp embossed ${brand} badge seamlessly integrated into the front fork and axle assembly (while keeping the rear wheel naturally matched to the chassis architecture rather than enclosing the rear wheel).`
            : '';

        if (isProductOnlyRef) {
          const sonyLabel = `Reference ${padRef(sonyIdx + 1)}`;
          const brandMark = fp?.productBrandMark?.trim() || 'SONY';
          const earcupClause = buildFrontWheelEarcupClause(sonyLabel, brandMark);
          const variationTwistClause = variation
            ? ` Architectural design direction (${variation.labelEs}): ${variation.architectureTwistEn}, ${variation.productIntegrationEn}.`
            : ' Architectural design direction: invent an original radical Neo-Tokyo / Syd Mead industrial chassis balancing sculpted armored fairing pods with exposed CNC mechanical linkages, braided cables, and custom wheel/thruster drums.';
          if (fp) {
            referenceParagraph = `Hyper-realistic industrial R&D editorial photograph of a COMPLETELY ORIGINAL futuristic ${techSubtypeLabelEn} engineered directly from ${sonyLabel} (${fp.productNameEs}): shape its entire chassis and structural silhouette around ${fp.vehicleMorphologyEn} — NEVER defaulting to a generic black smooth bullet-nose superbike!${variationTwistClause}${earcupClause}${customFusionClause} PREDOMINANT COLOR & HARDWARE IDENTITY FROM ${sonyLabel}: 100% of the bodywork colors, surface finishes, materials, and tactile hardware MUST come directly from ${sonyLabel} — ${fp.productDominantColorEn}; built with ${fp.productMaterialsEn}; physically integrating ${fp.productHardwareMotifsEn} and crisp embossed ${brandMark} markings across the body panels, wheel hubs, and recessed console — the SOLE prototype standing completely alone inside a ${techHangarPhrase}.`;
          } else {
            referenceParagraph = `Hyper-realistic industrial R&D editorial photograph of a COMPLETELY ORIGINAL futuristic ${techSubtypeLabelEn} engineered directly from ${sonyLabel}’s industrial hardware design: invent a bold, distinctive prototype silhouette shaped directly around ${sonyLabel}’s unique curves, structural bands, acoustic discs, grilles, and proportions (NEVER a generic black bullet-nose sportbike).${variationTwistClause}${earcupClause}${customFusionClause} 100% of the vehicle’s predominant bodywork color palette, surface finishes, metallic/polymer textures, recessed acoustic vents, tactile controls, and crisp embossed brand markings MUST come directly from ${sonyLabel} — the SOLE prototype standing completely alone inside a ${techHangarPhrase}.`;
          }
        } else if (resolvedSonyIdx >= 0) {
          const vehicleLabel = `Reference ${padRef(resolvedVehicleIdx + 1)}`;
          const sonyLabel = `Reference ${padRef(resolvedSonyIdx + 1)}`;
          const extraLabels = orderedRefs
            .map((_, idx) =>
              idx !== resolvedVehicleIdx && idx !== resolvedSonyIdx ? `Reference ${padRef(idx + 1)}` : ''
            )
            .filter(Boolean);
          const extraClause =
            extraLabels.length > 0
              ? `, supplemented by ${joinRefLabels(extraLabels)} for additional mechanical consistency`
              : '';
          const brandMark = fp?.productBrandMark?.trim() || 'SONY';
          const earcupClause = buildFrontWheelEarcupClause(sonyLabel, brandMark);

          if (isSubtleVariation) {
            const subtleArchitecture = variation
              ? `${variation.architectureTwistEn}; ${variation.productIntegrationEn}`
              : 'preserving the recognizable overall stance, wheelbase, and silhouette of the donor reference while introducing tasteful, subtle evolutionary refinements — gently re-contoured tank and tail surfaces, sharper recessed panel seam cuts, redesigned flush LED headlamp cowl, upgraded CNC fork/subframe brackets, and precision technical fasteners so it clearly evolves beyond a verbatim 1:1 copy';
            const ref01SubtleGuidance = fp?.vehicleMorphologyEn
              ? `Keep the recognizable vehicle class, balanced proportions, and overall posture of ${vehicleLabel} (${fp.vehicleMorphologyEn}) while introducing TASTEFUL SUBTLE DESIGN VARIATIONS so it is NOT an exact 1:1 identical clone, and COMPLETELY DISCARD ${vehicleLabel}’s original paint color`
              : `Keep the recognizable vehicle class, balanced proportions, and overall posture of ${vehicleLabel} while introducing TASTEFUL SUBTLE DESIGN VARIATIONS (refined fairing lines, updated headlight/cowl, tweaked tank/seat geometry, CNC brackets, and technical seam cuts) so it is NOT an exact 1:1 identical clone, and COMPLETELY DISCARD ${vehicleLabel}’s original paint color`;
            const productGuidance = fp
              ? `100% of the vehicle’s predominant bodywork color palette, primary surface finishes, materials, and signature hardware motifs MUST come directly from ${sonyLabel} (${fp.productNameEs}): ${fp.productDominantColorEn}; crafted with ${fp.productMaterialsEn}; physically building ${fp.productHardwareMotifsEn}, tactile controls, and crisp embossed ${brandMark} typography into the subtly refined panels, wheel hardware, and cockpit`
              : `100% of the vehicle’s predominant bodywork color palette, primary surface finishes, materials, perforated acoustic grilles, sliders/dials, and crisp embossed ${brandMark} typography MUST come directly from ${sonyLabel}, physically built into the subtly evolved bodywork, wheel assembly, and cockpit`;

            referenceParagraph = `Hyper-realistic industrial R&D concept ${techSubtypeLabelEn} — SUBTLE HI-TECH EVOLUTION fusing ${vehicleLabel} + ${sonyLabel}${extraClause}: ${ref01SubtleGuidance}. Apply disciplined subtle architectural refinements (${subtleArchitecture}).${earcupClause}${customFusionClause} PREDOMINANT COLOR & HARDWARE INTEGRATION FROM ${sonyLabel}: ${productGuidance} — maintaining believable real-world workshop engineering, clean exposed mechanical balance, and high-precision details — the SOLE vehicle standing completely alone inside a ${techHangarPhrase}.`;
          } else if (isCreativeVariation) {
            const variationArchitecture = variation
              ? `${variation.architectureTwistEn}; ${variation.productIntegrationEn}`
              : 'reshaping the nose cowl, split composite fairing shells, side intake pods, wheel shrouds, and exposed CNC mechanical bays into a fresh original prototype sculpted specifically around the product’s industrial form';
            const ref01Guidance = fp?.vehicleMorphologyEn
              ? `Draw vehicle class, futuristic hi-tech engineering intensity, and stance inspiration from ${vehicleLabel} (${fp.vehicleMorphologyEn}) — DO NOT clone ${vehicleLabel} 1:1 verbatim, and COMPLETELY DISCARD ${vehicleLabel}’s original paint color`
              : `Draw vehicle class, futuristic hi-tech engineering intensity, and stance inspiration from ${vehicleLabel} — DO NOT clone ${vehicleLabel} 1:1 verbatim, and COMPLETELY DISCARD ${vehicleLabel}’s original paint color`;
            const productGuidance = fp
              ? `100% of the vehicle’s predominant bodywork color palette, primary surface finishes, materials, and signature hardware motifs MUST come directly from ${sonyLabel} (${fp.productNameEs}): ${fp.productDominantColorEn}; crafted with ${fp.productMaterialsEn}; physically building ${fp.productHardwareMotifsEn}, tactile controls, and crisp embossed ${brandMark} typography into the vehicle’s reshaped shells, wheel hubs, and cockpit`
              : `100% of the vehicle’s predominant bodywork color palette, primary surface finishes, materials, perforated acoustic grilles, sliders/dials, and crisp embossed ${brandMark} typography MUST come directly from ${sonyLabel}, physically built into the reshaped outer shells, wheel shrouds, and cockpit`;

            referenceParagraph = `Hyper-realistic industrial R&D concept ${techSubtypeLabelEn} — CREATIVE HI-TECH VARIATION fusing ${vehicleLabel} + ${sonyLabel}${extraClause}: ${ref01Guidance}. Deliberately evolve and redesign the silhouette into a FRESH, DISTINCT futuristic variation (${variationArchitecture}) specifically sculpted to seamlessly integrate ${sonyLabel}.${earcupClause}${customFusionClause} PREDOMINANT COLOR & HARDWARE INTEGRATION FROM ${sonyLabel}: ${productGuidance} — combining precision composite armor panels with intricate exposed CNC mechanical engineering, braided cables, and workshop realism — the SOLE vehicle standing completely alone inside a ${techHangarPhrase}.`;
          } else if (fp) {
            const mechanicsDirective = fp.hasExposedMechanics
              ? `PRESERVE THE RADICAL EXPOSED RAW MECHANICAL CORE, braided hoses, cables, external suspension linkages, and skeletal chassis architecture established by ${vehicleLabel} — do NOT hide its distinctive open mechanical lower structure behind a generic smooth oval shell — while completely cladding and re-engineering every upper/side fairing panel, structural aluminum/polymer band, wheel cover/hub, and control module directly from ${sonyLabel}`
              : `Re-engineer every outer bodywork shell, wheel shroud/hub, structural trim band, and cockpit surface cleanly in ${sonyLabel}’s exact industrial architecture while strictly preserving ${vehicleLabel}’s unique silhouette and proportions`;

            referenceParagraph = `Hyper-realistic industrial R&D concept ${techSubtypeLabelEn} fusion photograph: STRICT MORPHOLOGY-ONLY LOCK from ${vehicleLabel} — lock 100% of ${vehicleLabel}’s exact vehicle class, radical silhouette, wheelbase, stance, nose/tail geometry, and proportions (${fp.vehicleMorphologyEn}), COMPLETELY DISCARDING ${vehicleLabel}’s original paint color and NEVER turning it into a generic smooth bullet-nose superbike or stock showroom vehicle.${earcupClause}${customFusionClause} PREDOMINANT COLOR & HARDWARE RE-SKINNING FROM ${sonyLabel}${extraClause}: 100% of the vehicle’s predominant bodywork color palette, primary surface finishes, materials, and signature hardware motifs MUST come directly from ${sonyLabel} — ${fp.productDominantColorEn}; built with ${fp.productMaterialsEn}; integrating ${fp.productHardwareMotifsEn}, tactile hardware controls, and crisp embossed ${brandMark} markings across the panels and wheel hubs. ${mechanicsDirective} — the SOLE vehicle standing completely alone inside a ${techHangarPhrase}.`;
          } else if (isTechMoto) {
            const motoWheelClause = hasFrontWheelEarcup
              ? `${earcupClause}${customFusionClause}`
              : `${customFusionClause} Full enclosed oversized matte-polymer aerodynamic wheel shrouds encasing BOTH the front and rear wheels directly shaped and colored from ${sonyLabel}’s Sony outer shell geometry,`;
            referenceParagraph = `Ultra-hi-tech fully enclosed concept motorcycle redesign (hyper-realistic editorial photograph): use ${vehicleLabel} strictly for its exact motorcycle morphology, radical silhouette, donor wheelbase, and stance (COMPLETELY DISCARDING ${vehicleLabel}’s original paint color), and COMPLETELY ENCASE AND REBUILD the entire vehicle from nose to tail into a 100% fully enclosed, seamless futuristic Neo-Tokyo / Syd Mead aerodynamic monocoque exoskeleton whose PREDOMINANT BODYWORK COLOR PALETTE, primary surface finishes, materials, and physical hardware come 100% from ${sonyLabel}${extraClause}. Completely seal every mechanical cavity, engine block, tubular frame rail, swingarm gap, and under-seat void inside sculpted composite armor shells finished strictly in ${sonyLabel}’s exact dominant colors and materials with razor-precise panel seams: one unbroken aerodynamic body matching ${vehicleLabel}’s distinctive profile flowing from the front nose over the flush integrated cockpit spine straight into a fully enclosed sculpted tail cowl (smooth solid top with zero transparent windshield, zero side mirrors, zero exposed engine block, zero open gap beneath the seat, and zero exposed exhaust pipes),${motoWheelClause} flush recessed razor-thin LED light blades front and rear, recessed metallic acoustic micro-vents directly matching ${sonyLabel}’s real grille and accent colors, flush tactile Sony control pads and micro-telemetry OLED strip recessed into the upper spine, subtle CNC titanium fasteners, and a crisp machined metallic SONY wordmark recessed into the side flank — the SOLE vehicle standing completely alone inside a clean bright white industrial R&D workshop hangar (ZERO other vehicles, trucks, or vans anywhere in the background) with glossy light-gray epoxy floor, faint yellow safety floor stripe, overhead linear LED bay lights, painted white steel columns, and green exit sign.`;
          } else if (isTechCar) {
            referenceParagraph = `Ultra-hi-tech fully enclosed concept car redesign (hyper-realistic editorial photograph): use ${vehicleLabel} strictly for its exact car morphology, silhouette, donor wheelbase, and stance (COMPLETELY DISCARDING ${vehicleLabel}’s original paint color), and COMPLETELY ENCASE AND REBUILD the entire vehicle into a 100% fully enclosed, seamless futuristic Neo-Tokyo / Syd Mead aerodynamic monocoque wedge hyper-prototype whose PREDOMINANT BODYWORK COLOR PALETTE, primary surface finishes, materials, and physical hardware come 100% from ${sonyLabel}${extraClause}.${earcupClause}${customFusionClause} Seal every gap into sculpted composite bodywork finished strictly in ${sonyLabel}’s exact dominant colors and finishes with razor-precise flush panel seams: an ultra-low monolithic aerodynamic wedge nose with a single flush smoked LED light blade, seamless flush darkened glass canopy (zero door handles, zero exterior mirrors), oversized solid flat matte-polymer aerodynamic wheel covers/shrouds encasing the wheels directly echoing ${sonyLabel}’s Sony industrial casing colors and finish, sculpted enclosed rear aero diffuser with flush recessed exhaust vents, recessed metallic acoustic grilles matching ${sonyLabel}’s real hardware accents, integrated tactile Sony hardware switches/sliders/micro-telemetry cockpit console, subtle CNC titanium fasteners, and a crisp machined metallic SONY wordmark recessed into the monolithic body — the SOLE vehicle standing completely alone inside a clean bright white industrial R&D workshop hangar (ZERO other vehicles, trucks, or vans anywhere in the background) with glossy light-gray epoxy floor, faint yellow safety floor stripe, overhead linear LED bay lights, painted white steel columns, and green exit sign.`;
          } else if (isTechRover) {
            referenceParagraph = `Ultra-hi-tech futuristic armored rover redesign (hyper-realistic industrial R&D photograph): lock ${vehicleLabel}’s exact off-road morphology, wheelbase, and stance (discarding its original paint color), and rebuild it into a Neo-Tokyo / Syd Mead armored tactical exploration rover finished 100% in ${sonyLabel}’s predominant color palette, surface materials, and industrial hardware${extraClause}${earcupClause}${customFusionClause} — combining bolted ballistic composite armor panels in ${sonyLabel}’s exact colors with exposed CNC double-wishbone suspension arms, braided hydraulic hoses, bundled wiring harnesses, massive airless honeycomb radial tires, recessed Sony acoustic grilles, tactile hardware console controls, and a crisp machined metallic SONY wordmark — the SOLE vehicle standing completely alone inside a ${techHangarPhrase}.`;
          } else if (isTechHyperPod) {
            referenceParagraph = `Ultra-hi-tech futuristic monocoque hyper-pod redesign (hyper-realistic industrial R&D photograph): use ${vehicleLabel} as the sculptural chassis morphology anchor (discarding its original paint color) and rebuild it into a seamless Neo-Tokyo / Syd Mead orbital hyper-pod finished 100% in ${sonyLabel}’s predominant color palette, surface materials, and hardware language${extraClause}${earcupClause}${customFusionClause} — sleek bolted composite fuselage, flush darkened glass bubble canopy, colossal hollow hubless orbital wheels exposing internal magnetic stator rings and braided high-voltage conduits, recessed Sony acoustic micro-vents, tactile rotary console deck, and crisp metallic SONY typography — the SOLE vehicle standing completely alone inside a ${techHangarPhrase}.`;
          } else if (isTechFlyingCraft) {
            referenceParagraph = `Ultra-hi-tech futuristic industrial VTOL flying craft redesign (hyper-realistic R&D hangar photograph): use ${vehicleLabel} as the chassis morphology anchor (discarding its original paint color) and rebuild it into a heavy-duty Neo-Tokyo / Syd Mead experimental VTOL / hover flying craft resting on articulated titanium landing skids, finished 100% in ${sonyLabel}’s predominant color palette, surface materials, and hardware architecture${extraClause}${customFusionClause} — angular bolted composite armor shells in ${sonyLabel}’s exact colors combined with exposed CNC gimbal actuators, braided steel hydraulic lines, bundled avionics wiring harnesses, vectored ducted turbofan thrusters (zero road wheels), recessed Sony tactical flight console, and crisp embossed metallic SONY typography — the SOLE aircraft standing completely alone inside a ${techHangarPhrase}.`;
          } else {
            referenceParagraph = `Ultra-hi-tech futuristic concept vehicle redesign (hyper-realistic editorial photograph): use ${vehicleLabel} strictly as the morphology and wheelbase anchor (discarding its original paint color) and rebuild its entire exterior into a futuristic Neo-Tokyo / Syd Mead industrial prototype finished 100% in ${sonyLabel}’s predominant color palette, materials, and hardware architecture${extraClause}${earcupClause}${customFusionClause}, combining bolted armor shells with exposed CNC mechanical linkages, braided cables, solid aerodynamic wheel covers, flush LED light blades, recessed Sony acoustic vents, tactile hardware controls, and a crisp machined metallic SONY wordmark — the SOLE vehicle standing completely alone inside a ${techHangarPhrase}.`;
          }
        } else {
          referenceParagraph = `Hyper-realistic industrial R&D editorial photography: transform ${joinRefLabels(refLabels)} into a radical Neo-Tokyo / retro-futuristic ${techSubtypeLabelEn} combining bolted matte composite armor shells with realistic patina, exposed braided cables and CNC mechanical engineering, solid aerodynamic shrouds, and authentic recessed hardware controls${customFusionClause} standing completely alone inside a ${techHangarPhrase}.`;
        }
      }
    } else if (
      isAmbianceProject &&
      ambianceRefPolicy === 'reference_detail' &&
      !hasExplicitCompositionRef
    ) {
      referenceParagraph = `Use ${joinRefLabels(refLabels)} to stay faithful to the focal subject, elements, materials, and lighting from the reference world while shifting to an intimate close-up detail framing and fresh angle rather than repeating the full wide layout.`;
    } else if (
      isAmbianceProject &&
      ambianceRefPolicy === 'reference_expansion' &&
      !hasExplicitCompositionRef
    ) {
      referenceParagraph = `Use ${joinRefLabels(refLabels)} for cohesive world architecture, terrain, materials, lighting, and atmosphere while depicting an unseen first-person path extending beyond the original frame rather than replicating the reference composition.`;
    } else if (
      isAmbianceProject &&
      ambianceRefPolicy === 'dna_mood_only' &&
      !hasExplicitCompositionRef
    ) {
      const customEntries = groupedRoleEntries.filter((e) => e.key.startsWith('custom_'));
      if (customEntries.length > 0) {
        const clauses = groupedRoleEntries.map((entry, idx) =>
          idx === 0
            ? `Use ${joinRefLabels(entry.labels)} for ${entry.purpose}`
            : `${joinRefLabels(entry.labels)} for ${entry.purpose}`
        );
        referenceParagraph = `${stripPeriod(clauses.join('; '))}; treat reference images strictly as color, lighting, and atmospheric mood guidance and create an entirely fresh location, vantage point, and composition rather than replicating the reference layout.`;
      } else {
        referenceParagraph = `Use ${joinRefLabels(refLabels)} strictly as a color palette, lighting, and atmospheric mood guide — depict an entirely new location, subject, and fresh composition from this world rather than replicating the reference image’s layout or landmark.`;
      }
    } else {
      const clauses = groupedRoleEntries.map((entry, idx) =>
        idx === 0
          ? `Use ${joinRefLabels(entry.labels)} for ${entry.purpose}`
          : `${joinRefLabels(entry.labels)} for ${entry.purpose}`
      );
      const framingYieldClause =
        framingSpec.enabled && !hasExplicitCompositionRef
          ? '; follow this scene’s framing, pose, and background rather than reference layout'
          : '';
      referenceParagraph = `${stripPeriod(clauses.join('; '))}${framingYieldClause}.`;
    }
  } else if (isTechVehicleProject) {
    // Zero-reference generation (Free Invention mode OR Reference mode before user uploads photos)
    referenceParagraph = buildFreeConceptLeadParagraph(null);
  }

  // 2. SHOT FRAMING & CAMERA (Block 2 — single concise natural sentence)
  const orientationPrefix = ASPECT_ORIENTATION_EN[scene.aspectRatio] ?? scene.aspectRatio;
  const shotShort = SHOT_LABEL_SHORT_EN[framingSpec.shotSize] ?? framingSpec.shotLabelEn.toLowerCase();
  const angleEn = norm(scene.cameraAngle, 'Ángulo de cámara')
    .replace(/\s+camera\s+angle$/i, '')
    .trim();
  const focalEn = norm(scene.focalLength, 'Lente / focal');
  const dofEn = norm(scene.depthOfField, 'Profundidad de campo');
  const rawLowerCropEn = norm(framingSpec.lowerCropBoundary, 'Límite inferior de recorte');
  const lowerCropInlineNegatives: string[] = [];
  const lowerCropPositiveParts: string[] = [];
  if (rawLowerCropEn) {
    for (const clause of parseCoordinatedConstraintClauses(rawLowerCropEn)) {
      if (clause.polarity === 'negative') {
        lowerCropInlineNegatives.push(clause.text);
      } else if (clause.text) {
        lowerCropPositiveParts.push(clause.text);
      }
    }
  }
  const lowerCropEn = lowerCropPositiveParts.join(', ');

  const framingBits: string[] = [];
  const leadShot = [
    orientationPrefix,
    angleEn ? angleEn.toLowerCase() : '',
    shotShort,
  ]
    .filter(Boolean)
    .join(' ');
  framingBits.push(leadShot);

  if (focalEn) {
    const mmMatch = focalEn.match(/\b(\d{2,3})\s*mm\b/i);
    const hasSpanishLensWords =
      /\b(narrativ[oa]|est[aá]ndar|retrato|cinematogr[aá]fic[oa]|angular|gran\s+angular|teleobjetivo|compresi[oó]n|perspectiva\s+natural|cl[aá]sic[oa])\b/i.test(
        focalEn
      );
    if (isNonPhotographic) {
      if (mmMatch) {
        framingBits.push(`${mmMatch[1]}mm perspective`);
      }
    } else if (mmMatch && (hasSpanishLensWords || /^\d{2,3}\s*mm$/i.test(focalEn))) {
      framingBits.push(`${mmMatch[1]}mm lens`);
    } else {
      framingBits.push(focalEn);
    }
  }
  if (dofEn && !isNonPhotographic) {
    const dofCleaned = dofEn
      .toLowerCase()
      .replace(/\bamplia\s*(?:or|\/|y|,)\s*deep\b/gi, 'deep')
      .replace(/\bdeep\s*(?:or|\/|y|,)\s*amplia\b/gi, 'deep')
      .replace(/\bamplia\b/gi, 'deep')
      .replace(/\bprofunda\b/gi, 'deep')
      .replace(/\breducida\b/gi, 'shallow')
      .replace(/\s+/g, ' ')
      .trim();
    framingBits.push(
      /depth of field|focus|bokeh/i.test(dofCleaned) ? dofCleaned : `${dofCleaned} depth of field`
    );
  }

  const isExplicitlyArchitectureFree =
    /\b(?:no|without|avoid|zero|sin)\s+(?:any\s+)?(?:architecture|buildings?|monoliths?|structures?|ruins)\b/i.test(
      `${scene.negativeInstructions ?? ''} ${scene.subjectAction ?? ''}`
    );

  const rawCropPhrase = buildCompactCropPhrase(framingSpec, subjectProfile, lowerCropEn);
  const cropPhrase =
    isExplicitlyArchitectureFree && rawCropPhrase
      ? rawCropPhrase
          .replace(/\barchitectural depth and\s+/gi, '')
          .replace(/\barchitectural\s+/gi, 'environmental ')
      : rawCropPhrase;
  if (cropPhrase) {
    framingBits.push(cropPhrase);
  }

  if (framingSpec.subjectPosition !== 'automatic' && framingSpec.subjectPositionEn) {
    framingBits.push(stripPeriod(framingSpec.subjectPositionEn).toLowerCase());
  }
  if (framingSpec.headroom !== 'automatic' && framingSpec.headroomEn) {
    framingBits.push(stripPeriod(framingSpec.headroomEn).toLowerCase());
  }
  if (framingSpec.negativeSpace !== 'automatic' && framingSpec.negativeSpaceEn) {
    framingBits.push(stripPeriod(framingSpec.negativeSpaceEn).toLowerCase());
  }

  // Extract positive vs negative inline clauses from custom framing & composition
  const inlineNegativeClauses: string[] = [...lowerCropInlineNegatives];
  const extraPositiveFraming: string[] = [];

  const splitInline = (rawText: string, labelEs: string) => {
    const normalized = norm(rawText, labelEs);
    if (!normalized) return;
    const parsed = parseCoordinatedConstraintClauses(normalized);
    for (const clause of parsed) {
      if (clause.polarity === 'negative') {
        inlineNegativeClauses.push(clause.text);
      } else if (clause.text) {
        extraPositiveFraming.push(clause.text);
      }
    }
  };

  const sanitizeHeroAssumedGeometry = (text: string): string => {
    if (!isTechVehicleProject || !hasApprovedTechVehicleHero) return text;
    return text
      .replace(
        /\boversized solid (?:matte-polymer )?(?:Sony )?(?:aero(?:dynamic)? )?(?:wheel )?shroud(?:s)? encasing (?:the )?(?:rear|front|both) wheel(?:s)?\b/gi,
        'the exact wheel, hub, and suspension assembly from Reference 01'
      )
      .replace(
        /\boversized solid (?:matte-polymer )?(?:Sony )?(?:aero(?:dynamic)? )?wheel shroud\b/gi,
        'the exact wheel and hub assembly from Reference 01'
      )
      .replace(
        /\bsolid (?:enclosed |shrouded )?rear wheel(?: volume| shroud| disc)?\b/gi,
        'exact rear wheel, swingarm, and tire assembly from Reference 01'
      )
      .replace(
        /\b(?:massive )?(?:solid |enclosed )?front wheel(?: shroud| disc)?\b/gi,
        'exact front wheel and hub assembly from Reference 01'
      )
      .replace(
        /\bfully enclosed tail section\b/gi,
        'exact rear tail, seat, and subframe section from Reference 01'
      )
      .replace(
        /\bseamless armored [^,.;]*tail cowl with zero under-seat gap\b/gi,
        'exact tail, saddle, and rear subframe assembly from Reference 01'
      )
      .replace(
        /\btapered [^,.;]*enclosed tail cowl\b/gi,
        'exact rear tail and subframe assembly from Reference 01'
      )
      .replace(
        /\benclosed (?:sculpted )?tail cowl\b/gi,
        'exact rear tail assembly from Reference 01'
      )
      .replace(
        /\brecessed flush aero exhaust vents\b/gi,
        'exact rear mechanical and exhaust hardware from Reference 01'
      )
      .replace(
        /\b(?:towering )?(?:enclosed )?monolithic bullet-nose(?: aero)? fairing\b/gi,
        'exact front nose and fairing architecture from Reference 01'
      )
      .replace(
        /\b100% (?:fully )?enclosed (?:ultra-hi-tech Neo-Tokyo \/ Syd Mead aerodynamic monocoque )?concept (motorcycle|car)\b/gi,
        'approved hi-tech concept $1 from Reference 01'
      );
  };

  splitInline(framingSpec.customInstructions, 'Instrucción personalizada de encuadre');
  splitInline(sanitizeHeroAssumedGeometry(scene.composition), 'Composición');

  if (extraPositiveFraming.length > 0) {
    framingBits.push(stripPeriod(extraPositiveFraming.join(', ')));
  }

  const framingParagraph = ensureSentence(framingBits.filter(Boolean).join(', '));

  // 3. SUBJECT, POSE & SCENE ACTION (Block 3 — scene-specific delta, no competing DNA dump)
  const subjectSentences: string[] = [];
  const rawChars = clean(scene.charactersInvolved);
  const charsEn = isAbsenceText(rawChars) ? '' : norm(rawChars, 'Sujetos / personajes');
  const actionEn = norm(scene.subjectAction, 'Acción y pose');
  const narrativeEn = norm(scene.narrativeDescription, 'Descripción narrativa');

  if (charsEn) {
    if (
      actionEn &&
      !charsEn.toLowerCase().includes(actionEn.toLowerCase().slice(0, 24))
    ) {
      subjectSentences.push(ensureSentence(`${stripPeriod(charsEn)}; ${actionEn[0].toLowerCase()}${actionEn.slice(1)}`));
    } else {
      subjectSentences.push(ensureSentence(charsEn));
    }
  } else if (actionEn) {
    subjectSentences.push(ensureSentence(actionEn));
  } else if (narrativeEn) {
    subjectSentences.push(ensureSentence(narrativeEn));
  }

  // Only add characterDesign DNA when NO primary visual reference is attached (prevents text vs pixels competition)
  if (!hasPrimarySubjectRef && charsEn && !isAbsenceText(project.visualDna.characterDesign)) {
    const dnaCharEn = norm(project.visualDna.characterDesign, 'Diseño de personajes (ADN)');
    if (dnaCharEn) {
      subjectSentences.push(ensureSentence(dnaCharEn));
    }
  }

  const sanitizeTechVehicleStockWording = (text: string): string => {
    if (!isTechVehicleProject) return text;
    let cleaned = text.replace(
      /,?\s*and\s+(?:parked\s+)?(?:utilitarian\s+)?white\s+(?:utilitarian\s+)?support\s+trucks[^.;,]*/gi,
      ', with an open empty white hangar bay completely free of any other vehicles in the background'
    );
    const hasCustomColorOrVariation = Boolean(
      project.techVehicleFusionProfile ||
        project.techVehicleVariationMode === 'creative_variation' ||
        project.techVehicleVariationMode === 'subtle_variation' ||
        isTechFreeConcept
    );
    if (hasCustomColorOrVariation) {
      const replacementColor =
        project.techVehicleFusionProfile?.productDominantColorEn ||
        'product-matched finished';
      cleaned = cleaned
        .replace(/\bmatte-obsidian\b/gi, replacementColor)
        .replace(/\brecessed copper(?:-metallic)? acoustic\b/gi, 'recessed product-matched acoustic')
        .replace(/\bcopper-metallic\b/gi, 'product-matched metallic');
    }
    const allowsExposedOrVariation = Boolean(
      project.techVehicleVariationMode === 'creative_variation' ||
        project.techVehicleVariationMode === 'subtle_variation' ||
        isTechFreeConcept ||
        project.techVehicleFusionProfile?.hasExposedMechanics
    );
    if (allowsExposedOrVariation) {
      cleaned = cleaned
        .replace(
          /100% fully enclosed ultra-hi-tech Neo-Tokyo \/ Syd Mead aerodynamic monocoque concept motorcycle/gi,
          'radical futuristic hi-tech Neo-Tokyo / Syd Mead industrial prototype motorcycle'
        )
        .replace(
          /completely seal the engine, frame, under-seat cavity, and exhaust inside [^.;]+/gi,
          'blend sculpted product-matched composite armor panels with intricate exposed CNC mechanical engineering, braided cables, custom wheel hubs, recessed acoustic vents, and embossed SONY typography'
        );
    }
    if (hasApprovedTechVehicleHero) {
      return sanitizeHeroAssumedGeometry(cleaned);
    }
    return cleaned
      .replace(/\b(?:the\s+)?(?:custom\s+)?(?:modern\s+)?(?:sportbike|superbike)\b/gi, (m) =>
        /^the\b/i.test(m)
          ? 'The radical hi-tech prototype motorcycle'
          : 'radical hi-tech prototype motorcycle'
      )
      .replace(/\bbelly\s+pan\b/gi, 'sculpted lower fairing');
  };

  const rawSubjectParagraph = sanitizeTechVehicleStockWording(
    subjectSentences.filter(Boolean).join(' ')
  );
  const isTechFrontExteriorScene =
    isTechVehicleProject &&
    (scene.number === 1 || scene.number === 2 || scene.number === 7);
  const canonicalSonyProductName = isTechVehicleProject
    ? resolveTechVehicleSonyProductName(project.name)
    : '';
  const combinedFrontCheck = `${referenceParagraph} ${rawSubjectParagraph}`.toLowerCase();
  const needsFrontFasciaRule =
    isTechFrontExteriorScene &&
    (!combinedFrontCheck.includes('rectangular multi-element led headlight') ||
      (canonicalSonyProductName !== 'SONY' &&
        !combinedFrontCheck.includes(canonicalSonyProductName.toLowerCase())));
  const frontFasciaSentence = needsFrontFasciaRule
    ? `Front fascia & Sony product identity: ${buildTechVehicleFrontFasciaRuleEn(project.name)}, with embossed metallic SONY branding on the body/fork shroud.`
    : '';
  const subjectParagraph = [rawSubjectParagraph, frontFasciaSentence]
    .filter(Boolean)
    .join(' ');

  // 4. SETTING, LIGHTING & ATMOSPHERE (Block 4)
  const envSentences: string[] = [];
  const locationEn = sanitizeTechVehicleStockWording(
    norm(scene.locationAndEnvironment, 'Ubicación y entorno')
  );
  const lightingEn = sanitizeTechVehicleStockWording(
    norm(scene.lighting, 'Iluminación de escena')
  );
  const dnaLightingEn = !lightingEn
    ? norm(project.visualDna.lightingDirectionIntensity, 'Iluminación (ADN)')
    : '';
  const dnaAtmosphereEn = norm(project.visualDna.atmosphericDensity, 'Atmósfera (ADN)');

  if (locationEn) {
    envSentences.push(ensureSentence(`Setting: ${stripPeriod(locationEn)}`));
  } else if (!hasEnvironmentRef && project.visualDna.environmentalDesign) {
    const envDna = norm(project.visualDna.environmentalDesign, 'Entorno (ADN)');
    if (envDna) envSentences.push(ensureSentence(`Setting: ${stripPeriod(envDna)}`));
  }

  const effectiveLighting = lightingEn || dnaLightingEn;
  if (effectiveLighting) {
    envSentences.push(ensureSentence(effectiveLighting));
  }
  if (
    dnaAtmosphereEn &&
    !`${locationEn} ${effectiveLighting}`
      .toLowerCase()
      .includes(dnaAtmosphereEn.toLowerCase().slice(0, 18))
  ) {
    const safeAtmo = isExplicitlyArchitectureFree
      ? dnaAtmosphereEn
          .split(/(?<=[.!?])\s+/)
          .filter(
            (sentence) =>
              !/\b(architecture|architectural|buildings?|monoliths?|structures?|ruins)\b/i.test(
                sentence
              )
          )
          .join(' ')
          .trim()
      : dnaAtmosphereEn;
    if (safeAtmo) {
      envSentences.push(ensureSentence(safeAtmo));
    }
  }

  // 5. VISUAL FINISH, MATERIALS & PALETTE DELTA (Block 5)
  const finishBits: string[] = [];
  const rawStyleEn = norm(project.visualDna.artisticStyle, 'Estilo artístico (ADN)');
  if (rawStyleEn) {
    const positiveStyleParts: string[] = [];
    for (const clause of parseCoordinatedConstraintClauses(rawStyleEn)) {
      if (clause.polarity === 'negative') {
        inlineNegativeClauses.push(clause.text);
      } else if (clause.text) {
        if (
          isExplicitlyArchitectureFree &&
          /\b(megalithic|brutalism|brutalist|architecture|architectural|monoliths?|buildings?)\b/i.test(
            clause.text
          )
        ) {
          continue;
        }
        positiveStyleParts.push(stripPeriod(clause.text));
      }
    }
    if (positiveStyleParts.length > 0) {
      finishBits.push(positiveStyleParts.join(', '));
    }
  }

  if (!hasMaterialRef && project.visualDna.materialsAndTextures) {
    const matEn = norm(project.visualDna.materialsAndTextures, 'Materiales (ADN)');
    if (matEn && matEn.length <= 140) {
      finishBits.push(stripPeriod(matEn));
    }
  }

  const hasAttachedProductRef =
    isTechVehicleProject &&
    orderedRefs.some(
      (r) =>
        r.category === 'tech_props' ||
        /sony|producto|aud[ií]fonos|walkman|cd|hardware|product/i.test(
          `${r.name} ${r.description}`
        )
    );
  const rawPaletteNames = (project.visualDna.colorPalette ?? [])
    .slice(0, 4)
    .map((s) => norm(s.name, 'Paleta de color'))
    .filter(Boolean);
  const isUnsyncedDefaultObsidianPalette =
    hasAttachedProductRef &&
    !project.techVehicleFusionProfile &&
    /obsidian|obsidiana/i.test(rawPaletteNames.join(' ')) &&
    /copper|cobre/i.test(rawPaletteNames.join(' '));
  const paletteNames = isUnsyncedDefaultObsidianPalette ? [] : rawPaletteNames;
  if (paletteNames.length > 0) {
    finishBits.push(`palette of ${paletteNames.join(', ')}`);
  }

  if (filmGrainEnabled) {
    const grainAdj =
      sceneEffects.filmGrain.intensity === 'strong'
        ? 'pronounced tactile organic 35mm film grain'
        : sceneEffects.filmGrain.intensity === 'moderate'
          ? 'moderate organic 35mm film grain'
          : 'subtle fine organic 35mm film grain';
    finishBits.push(grainAdj);
  }

  if (scene.resolution && modelProfile !== 'midjourney') {
    finishBits.push(`target resolution ${scene.resolution}`);
  }

  const finishSentence = finishBits.length > 0 ? ensureSentence(finishBits.join('; ')) : '';
  const environmentAndFinishParagraph = [...envSentences, finishSentence]
    .filter(Boolean)
    .join(' ');

  // 6. CONCISE POLARITY-SAFE RESTRICTIONS (Block 6)
  const rawNegatives: string[] = [];

  // Framing exclusions (concise)
  rawNegatives.push(...buildCompactFramingExclusions(framingSpec, subjectProfile));

  if (hasStudioTurnaroundRef) {
    rawNegatives.push('no plain white studio background', 'no multi-panel turnaround layout');
  }
  if (
    isAmbianceProject &&
    !isAmbianceReferenceSceneZero &&
    orderedRefs.length > 0 &&
    !hasExplicitCompositionRef
  ) {
    if (ambianceRefPolicy === 'reference_detail') {
      rawNegatives.push('no copy of full wide reference layout');
    } else {
      rawNegatives.push('no copy of reference image layout or exact composition');
    }
  }
  if (isTechVehicleProject) {
    const fp = project.techVehicleFusionProfile ?? null;
    const negSceneMeta = `${scene.name} ${scene.narrativeDescription} ${scene.customDirectionBrief ?? ''}`;
    const isIsolatedMotoRearShockMacro =
      isTechMoto &&
      (scene.shotSize === 'extreme_close_up' || scene.number === 6) &&
      /\b(amortiguador|monoshock|mono-shock|coilover|rear\s+(?:wheel\s+)?shock|suspension\s+coil|shock\s+absorber)\b/i.test(
        negSceneMeta
      ) &&
      scene.number !== 4 &&
      scene.number !== 5;
    const isIsolatedMotoBrakeMacro =
      isTechMoto &&
      !isIsolatedMotoRearShockMacro &&
      (scene.shotSize === 'extreme_close_up' || scene.number === 6) &&
      /\b(freno|brake\s*lever|brake\s*caliper|master\s*cylinder|hydraulic\s*brake|manubrio|handlebar)\b/i.test(
        negSceneMeta
      ) &&
      scene.number !== 4 &&
      scene.number !== 5 &&
      !/\b(tank\s+control\s+console|recessed\s+sony\s+tank\s+control\s+console)\b/i.test(
        scene.narrativeDescription
      );
    const isIsolatedCarSteeringMacro =
      isTechCar &&
      (scene.shotSize === 'extreme_close_up' || scene.number === 6) &&
      /\b(volante|steering\s+wheel|yoke\s+steering)\b/i.test(negSceneMeta) &&
      scene.number !== 4 &&
      scene.number !== 5 &&
      !/\b(recessed\s+sony\s+automotive\s+center\s+console|both\s+the\s+recessed\s+sony\s+tactile\s+center\s+console)\b/i.test(
        scene.narrativeDescription
      );
    const isIsolatedMacroControlScene =
      isIsolatedMotoRearShockMacro || isIsolatedMotoBrakeMacro || isIsolatedCarSteeringMacro;
    const isCockpitScene =
      !isIsolatedMacroControlScene &&
      (scene.number === 4 ||
        scene.number === 5 ||
        (!isTechMoto && scene.number === 6) ||
        /\b(consola|console|cockpit|interior|manubrio|handlebar|volante|yoke|palanca|flight\s*stick)\b/i.test(
          `${scene.name} ${scene.narrativeDescription}`
        ));
    const isCreativeVar = project.techVehicleVariationMode === 'creative_variation';
    const isSubtleVar = project.techVehicleVariationMode === 'subtle_variation';
    const hasFrontWheelEarcup = Boolean(project.techVehicleFrontWheelEarcup);
    const hasOnlyProductRef =
      orderedRefs.length === 1 &&
      (orderedRefs[0].category === 'tech_props' ||
        /sony|producto|aud[ií]fonos|walkman|cd|hardware|product/i.test(
          `${orderedRefs[0].name} ${orderedRefs[0].description}`
        ));

    if (hasApprovedTechVehicleHero && !isIsolatedMacroControlScene) {
      rawNegatives.push(
        'no altering the front or rear wheel design, adding unrequested wheel shrouds/covers/speaker hubs, or modifying the swingarm, suspension, or tail structure from Reference 01'
      );
    } else if (!hasApprovedTechVehicleHero && isSubtleVar && orderedRefs.length >= 2) {
      rawNegatives.push(
        'no verbatim 1:1 identical clone of Reference 01 — include subtle tasteful evolutionary refinements in panel seams, headlight cowl, tank/seat geometry, and CNC details',
        'no copying the original donor vehicle paint color from Reference 01',
        'no defaulting the bodywork to unrelated matte black or copper when Reference 02 defines the predominant color palette'
      );
    } else if (!hasApprovedTechVehicleHero && isCreativeVar && orderedRefs.length >= 2) {
      rawNegatives.push(
        'no rigid 1:1 verbatim clone of Reference 01 — create a fresh hi-tech design variation integrating Reference 02',
        'no copying the original donor vehicle paint color from Reference 01',
        'no defaulting the bodywork to unrelated matte black or copper when Reference 02 defines the predominant color palette'
      );
    } else if (!hasApprovedTechVehicleHero && hasOnlyProductRef) {
      rawNegatives.push(
        'no generic repeat smooth black bullet-nose sportbike silhouette',
        'no defaulting to unrelated matte black or copper when Reference 01 defines the predominant color palette'
      );
    } else if (!hasApprovedTechVehicleHero && fp) {
      rawNegatives.push(
        'no copying the original donor vehicle paint color from Reference 01',
        'no defaulting the bodywork to unrelated matte black or copper when Reference 02 defines the predominant color palette',
        'no generic smooth bullet-nose superbike silhouette overriding Reference 01’s exact morphology'
      );
    }
    if (!hasApprovedTechVehicleHero && hasFrontWheelEarcup && !isIsolatedMacroControlScene) {
      rawNegatives.push(
        'no bare uncovered conventional spoked front wheel — the front wheel MUST be covered by the sculpted headphone earcup shroud from the product reference'
      );
    }
    if (isTechMoto) {
      if (
        hasApprovedTechVehicleHero ||
        isTechFreeConcept ||
        fp?.hasExposedMechanics ||
        isCreativeVar ||
        isSubtleVar ||
        hasOnlyProductRef ||
        isIsolatedMotoRearShockMacro ||
        isIsolatedMotoBrakeMacro
      ) {
        rawNegatives.push(
          'no stock factory street motorcycle or showroom superbike',
          'no side mirrors',
          'no MotoGP winglets',
          'no aftermarket retail exhaust brand decals'
        );
      } else {
        rawNegatives.push(
          'no stock factory street motorcycle or showroom superbike',
          'no exposed engine block or open tubular frame gaps',
          'no open gap under the seat',
          'no exposed conventional exhaust pipe',
          'no transparent windshield',
          'no side mirrors',
          'no MotoGP winglets',
          'no aftermarket retail exhaust brand decals',
          'no shallow SONY sticker on a normal factory bike'
        );
      }
      if (isIsolatedMotoRearShockMacro) {
        rawNegatives.push(
          'no pulling back to show the whole motorcycle, front wheel, handlebars, or fuel tank console',
          'no Sony tank console or front brake lever hijacking the rear shock absorber macro frame',
          'no flat symmetrical bland straight-on framing'
        );
      } else if (isIsolatedMotoBrakeMacro) {
        rawNegatives.push(
          'no pulling back to show the full fuel tank console, seat, or whole motorcycle',
          'no Sony tank console hijacking the macro brake frame',
          'no flat symmetrical bland straight-on framing'
        );
      } else if (isCockpitScene) {
        rawNegatives.push(
          isTechFreeConcept
            ? 'no blank empty fuel tank without the recessed tactile console'
            : 'no blank empty fuel tank without the recessed Sony console',
          'no flat symmetrical bland straight-on framing'
        );
      }
    } else if (isTechCar) {
      rawNegatives.push(
        'no generic modern showroom supercar',
        'no stock factory street bodywork',
        'no exterior side mirrors or protruding door handles',
        'no shallow SONY sticker on a normal factory car'
      );
      if (isIsolatedCarSteeringMacro) {
        rawNegatives.push(
          'no pulling back to show the full dashboard, center console, or entire cabin',
          'no center console hijacking the macro steering wheel frame',
          'no flat symmetrical bland straight-on framing'
        );
      } else if (isCockpitScene) {
        rawNegatives.push(
          'no blank generic dashboard without the recessed Sony center console',
          'no flat symmetrical bland straight-on framing'
        );
      }
    } else if (isTechRover) {
      rawNegatives.push(
        'no ordinary consumer SUV or civilian pickup truck',
        'no generic chrome dealership wheels',
        'no cartoon sci-fi toy look'
      );
      if (isCockpitScene) {
        rawNegatives.push(
          'no blank generic dashboard without the tactical control deck',
          'no flat symmetrical bland straight-on framing'
        );
      }
    } else if (isTechHyperPod) {
      rawNegatives.push(
        'no ordinary stock sedan or conventional spoked car wheels',
        'no exterior side mirrors or protruding door handles',
        'no cartoon sci-fi toy look'
      );
      if (isCockpitScene) {
        rawNegatives.push(
          'no blank empty cockpit without the sculpted tactile center console',
          'no flat symmetrical bland straight-on framing'
        );
      }
    } else if (isTechFlyingCraft) {
      rawNegatives.push(
        'no road wheels or conventional rubber car tires',
        'no ordinary airplane or cartoon spaceship look',
        'no glossy plastic sci-fi toy finish'
      );
      if (isCockpitScene) {
        rawNegatives.push(
          'no blank empty cockpit without the dense tactile avionics console',
          'no flat symmetrical bland straight-on framing'
        );
      }
    } else {
      rawNegatives.push(
        'no stock factory street vehicle',
        'no shallow SONY sticker on a normal factory vehicle'
      );
    }
    if (isTechFrontExteriorScene) {
      rawNegatives.push(
        'no SONY text or lettering inside the white rectangular LED headlight lens'
      );
    }
    rawNegatives.push(
      'no other vehicles, trucks, vans, or parked machines in the background',
      'no CGI look',
      'no 3D render gloss',
      'no plastic toy finish',
      'no floating white studio cutout'
    );
  }

  // Inline negatives from scene composition / custom framing
  rawNegatives.push(...inlineNegativeClauses);

  const isSuppressedGrainBan = (text: string): boolean =>
    filmGrainEnabled && classifyFilmGrainDirective(text).kind === 'complete_prohibition';

  const suppressStaleEnclosedBikeBans =
    isTechVehicleProject &&
    (hasApprovedTechVehicleHero ||
      isTechFreeConcept ||
      project.techVehicleVariationMode === 'creative_variation' ||
      project.techVehicleVariationMode === 'subtle_variation' ||
      Boolean(project.techVehicleFusionProfile?.hasExposedMechanics) ||
      (orderedRefs.length === 1 && hasAttachedProductRef));

  const isSuppressedTechEnclosedBan = (text: string): boolean =>
    suppressStaleEnclosedBikeBans &&
    /\b(?:exposed\s+engine\s+block|open\s+tubular\s+frame|open\s+gap\s+under\s+the\s+seat|exposed\s+conventional\s+exhaust)\b/i.test(
      text
    );

  // Scene negative instructions (polarity-safe: never invert positive preservation directives)
  const sceneNegEn = norm(scene.negativeInstructions, 'Restricciones de escena');
  if (sceneNegEn) {
    const parsedSceneNeg = parseCoordinatedConstraintClauses(sceneNegEn);
    for (const c of parsedSceneNeg) {
      if (
        c.text &&
        c.polarity === 'negative' &&
        !isSuppressedGrainBan(c.text) &&
        !isSuppressedTechEnclosedBan(c.text)
      ) {
        rawNegatives.push(c.text);
      }
    }
  }

  // Global project visual restrictions (polarity-safe: never invert positive preservation directives)
  const dnaNegEn = norm(project.visualDna.visualRestrictions, 'Restricciones visuales (ADN)');
  if (dnaNegEn) {
    const parsedDnaNeg = parseCoordinatedConstraintClauses(dnaNegEn);
    for (const c of parsedDnaNeg) {
      if (
        c.text &&
        c.polarity === 'negative' &&
        !isSuppressedGrainBan(c.text) &&
        !isSuppressedTechEnclosedBan(c.text)
      ) {
        rawNegatives.push(c.text);
      }
    }
  }

  // Deduplicate restrictions while strictly preserving negative operators
  // Also skip redundant coordinated phrases (e.g. "no overlaid text or watermarks")
  // when every sub-part ("overlaid text", "watermarks") is already listed.
  const seenNeg = new Set<string>();
  const cleanNegatives: string[] = [];
  for (const item of rawNegatives) {
    const cleanedItem = stripPeriod(item);
    if (!cleanedItem) continue;
    const normalizedKey = cleanedItem
      .toLowerCase()
      .replace(/^(?:no|never|avoid|without|zero|do\s+not|don't|exclude)\s+/i, '')
      .replace(/\s+/g, ' ')
      .trim();
    const canonicalNegKey =
      /^(?:cgi\s+(?:look|appearance|style|render)|3d\s+cgi)$/i.test(normalizedKey)
        ? 'cgi look'
        : /^floating\s+(?:white\s+)?studio\s+cutouts?$/i.test(normalizedKey)
          ? 'floating white studio cutout'
          : normalizedKey;
    if (!canonicalNegKey || seenNeg.has(canonicalNegKey)) continue;
    const splitParts = canonicalNegKey
      .split(/\s*(?:,\s*(?:or|and)\s+|\s+(?:or|and)\s+|,\s*)/)
      .map((p) => p.trim())
      .filter(Boolean);
    if (splitParts.length > 1 && splitParts.every((p) => seenNeg.has(p))) {
      continue;
    }
    seenNeg.add(canonicalNegKey);
    if (splitParts.length > 1) {
      splitParts.forEach((p) => {
        if (p.length >= 6) seenNeg.add(p);
      });
    }
    cleanNegatives.push(cleanedItem);
  }

  let restrictionsParagraph = '';
  if (cleanNegatives.length > 0) {
    const formattedItems = cleanNegatives.map((item, idx) =>
      idx === 0
        ? `${item[0].toUpperCase()}${item.slice(1)}`
        : item.replace(
            /^(No|Zero|Never|Avoid|Without|Exclude|Eliminate|Prevent|Reject|Prohibit|Forbid|Do not|Don't)\b/,
            (m) => m.toLowerCase()
          )
    );
    restrictionsParagraph = `Restrictions: ${formattedItems.join(', ')}.`;
  }

  const paragraphs = [
    referenceParagraph,
    framingParagraph,
    subjectParagraph,
    environmentAndFinishParagraph,
    restrictionsParagraph,
  ].filter(Boolean);

  let finalPrompt = paragraphs.join('\n\n');
  if (modelProfile === 'midjourney' && scene.aspectRatio) {
    finalPrompt = `${finalPrompt} --ar ${scene.aspectRatio}`;
  }

  return {
    prompt: finalPrompt,
    normalizationMappings,
    normalizationWarnings,
    practicalHintsEs,
  };
}
