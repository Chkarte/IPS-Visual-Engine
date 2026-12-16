import type {
  AnimationIntensityId,
  CameraMovementId,
  Project,
  Scene,
  SceneImageVersion,
  ShotSizeId,
  TechVehicleSubtype,
  VisualDna,
  VisualReference,
} from '../types/project';
import {
  TECH_VEHICLE_FLYING_CRAFT_TEMPLATE,
  TECH_VEHICLE_HYPER_POD_TEMPLATE,
  TECH_VEHICLE_ROVER_TEMPLATE,
} from './techVehicleArchetypeTemplates';

export type TechVehicleSlotId =
  | 'hero_general_wide'
  | 'front_detail'
  | 'rear_detail'
  | 'interior_console_steering'
  | 'console_detail'
  | 'steering_handlebar_detail'
  | 'low_angle_front_wheel'
  | 'overhead_rear_view';

export type TechVehicleReferenceFocus =
  | 'dual_fusion_full'
  | 'vehicle_aero_with_sony_finish'
  | 'sony_hardware_hero_integration'
  | 'steering_cockpit_continuity';

export interface TechVehicleTemplateSlot {
  number: number;
  id: TechVehicleSlotId;
  actEs:
    | 'Acto I · Presencia y exteriores'
    | 'Acto II · Interior, consola y mandos'
    | 'Acto III · Ángulos dramáticos de cierre';
  shortLabelEs: string;
  titleEs: string;
  directorBriefEs: string;
  directorSpecEn: string;
  compositionEn: string;
  lightingEn: string;
  cameraNotesEn: string;
  referenceFocus: TechVehicleReferenceFocus;
  recommendedShotSize: ShotSizeId;
  recommendedCameraAngle: string;
  recommendedCameraMovement: CameraMovementId;
  recommendedIntensity: AnimationIntensityId;
  recommendedDurationSeconds: number;
}

const CONTINUOUS_EASE_OUT = 'easing gently to a steady stop.';

const SONY_PRODUCT_PLACEHOLDER = '__SONY_PRODUCT_NAME__';

/**
 * Canonical rule for `tech_vehicle` projects:
 * The Sony product name defined in the Master Template and Visual DNA
 * ALWAYS matches `project.name` (trimmed). Fallback is 'SONY' only if blank/untitled.
 */
export function resolveTechVehicleSonyProductName(projectName?: string | null): string {
  const cleaned = (projectName ?? '').replace(/\s+/g, ' ').trim();
  if (!cleaned || /^nuevo proyecto$/i.test(cleaned)) {
    return 'SONY';
  }
  return cleaned;
}

/**
 * Canonical front headlight + recessed product-name plate rule (matching approved Scene 02 fascia):
 * - Clean bright white rectangular multi-element LED headlight bar (pure LED optics, zero text inside lens)
 * - Recessed dark matte textured badge plate positioned directly underneath displaying the Sony product name
 */
export function buildTechVehicleFrontFasciaRuleEn(projectName?: string | null): string {
  const productName = resolveTechVehicleSonyProductName(projectName);
  return `a clean bright white rectangular multi-element LED headlight bar inset flush into the front nose (pure white LED optics with zero text inside the lens) with a recessed dark matte textured badge plate positioned directly underneath the headlight displaying crisp "${productName}" typography`;
}

/**
 * Positive, Veo-3-safe front headlight + under-headlight plate anchor for Scene 01, 02, and 07 videos.
 * Prevents Veo 3 from hallucinating duplicate brand text inside the headlight lens when orbiting toward the nose.
 */
export function buildTechVehicleFrontFasciaVideoAnchor(projectName?: string | null): string {
  const productName = resolveTechVehicleSonyProductName(projectName);
  return `The front nose keeps its clean bright white rectangular multi-element LED headlight bar and the recessed dark matte badge plate directly underneath reading "${productName}" solid and unchanged.`;
}

/**
 * Idempotently stamps the canonical Sony product name (= project.name) and front headlight/plate
 * signature into a `tech_vehicle` project's Visual DNA without duplicating or bleeding stale colors.
 */
export function applySonyProductNameToTechVehicleVisualDna(
  visualDna: VisualDna,
  projectName?: string | null
): VisualDna {
  const productName = resolveTechVehicleSonyProductName(projectName);
  const genreBase = (visualDna.visualGenre || '')
    .replace(/\s*\|\s*Sony Product:\s*[^|]+$/i, '')
    .trim();
  const nextVisualGenre = genreBase
    ? `${genreBase} | Sony Product: ${productName}`
    : `Radical retro-futuristic hi-tech concept prototype & Sony industrial hardware fusion showcase | Sony Product: ${productName}`;

  const frontSignatureClause = `Front fascia signature: clean bright white rectangular multi-element LED headlight bar (pure white LED optics, zero text inside the light) with a recessed dark matte textured badge plate directly underneath reading "${productName}", paired with embossed metallic SONY branding`;
  const materialsBase = (visualDna.materialsAndTextures || '')
    .replace(/(?:;\s*|\.\s*)?Front fascia signature:[\s\S]*$/i, '')
    .trim()
    .replace(/[.;\s]+$/, '');
  const nextMaterialsAndTextures = materialsBase
    ? `${materialsBase}; ${frontSignatureClause}`
    : frontSignatureClause;

  return {
    ...visualDna,
    visualGenre: nextVisualGenre,
    materialsAndTextures: nextMaterialsAndTextures,
  };
}

export function getTechVehicleStaticSubjectAnchor(
  vehicleSubtype: TechVehicleSubtype = 'motorcycle'
): string {
  const noun =
    vehicleSubtype === 'car'
      ? 'custom concept car'
      : vehicleSubtype === 'motorcycle'
        ? 'custom concept motorcycle'
        : 'custom concept vehicle';
  return `The ${noun} and all visible parts stay completely still, solid, and unchanged in place inside the white hangar; only the camera moves.`;
}

/**
 * Canonical 8-scene Hyper-Realistic MOTORCYCLE Hi-Tech × Sony Blueprint (Scenes 01 -> 08).
 * Every scene uses clean invisible-camera choreography around the parked prototype with natural
 * tempo shifts (slow -> smooth acceleration -> gentle stop, or brisk -> smooth slow-down hold)
 * and zero physical rig nouns or vehicle-part motion verbs.
 */
export const TECH_VEHICLE_MOTORCYCLE_TEMPLATE: readonly TechVehicleTemplateSlot[] = [
  {
    number: 1,
    id: 'hero_general_wide',
    actEs: 'Acto I · Presencia y exteriores',
    shortLabelEs: 'Plano general moto',
    titleEs: 'Plano general de la motocicleta hi-tech',
    directorBriefEs:
      `Plano general 3/4 de alto impacto de la motocicleta ultra hi-tech 100% CERRADA (monocasco sellado de punta a cola, ruedas carenadas, faro delantero LED rectangular blanco multi-elemento con placa negra mate texturizada debajo con el nombre del producto "${SONY_PRODUCT_PLACEHOLDER}" y marca SONY metálica en el lateral) TOTALMENTE SOLA en un hangar blanco R&D limpio y vacío (sin ningún otro vehículo al fondo), con piso epóxico gris brillante, línea amarilla de seguridad y luces LED lineales en el techo. Animación: curva continua suave de cámara hacia el frente 3/4 de la moto inmóvil manteniendo intacto el faro LED blanco y la placa "${SONY_PRODUCT_PLACEHOLDER}".`,
    directorSpecEn:
      `Dramatic editorial low-three-quarter full-body hero photograph of a 100% fully enclosed ultra-hi-tech Neo-Tokyo / Syd Mead aerodynamic monocoque concept motorcycle standing completely alone inside an empty clean bright white industrial R&D workshop hangar (ZERO other vehicles, trucks, or vans anywhere in the background) on a smooth semi-gloss light-gray sealed epoxy floor with soft mirror reflections, subtle workshop scuffs, a faint faded yellow floor safety stripe, and black floor power cables; painted white paneled walls, vertical white steel I-beam columns, white service door with glowing green emergency exit sign, and overhead linear LED bay light strips; completely seal the engine, frame, under-seat cavity, and exhaust inside sculpted matte-obsidian armor panels with oversized solid matte-polymer Sony aero shrouds encasing both wheels, a clean bright white rectangular multi-element LED headlight bar inset flush into the front nose with a recessed dark matte textured badge plate directly underneath displaying "${SONY_PRODUCT_PLACEHOLDER}", recessed copper acoustic vents, and machined metallic SONY typography on the fork shroud.`,
    compositionEn:
      'Bold diagonal 3/4 vertical 9:16 editorial framing with crisp reflections and the faint yellow floor safety line anchoring the low heroic stance, strong foreground depth, and uncluttered bright white architectural workshop columns and overhead linear LED bay lights behind.',
    lightingEn:
      'Bright cool-neutral (~5600K) overhead linear industrial LED workshop bay light strips acting as crisp studio softboxes, carving clean elongated specular highlights along the matte-obsidian monocoque curves, metallic SONY bevels, and smooth semi-gloss light-gray epoxy floor reflections.',
    cameraNotesEn: `In one continuous, uninterrupted shot, the camera glides smoothly forward along a gentle curve toward the front three-quarter angle of the parked custom concept motorcycle at low eye level, ${CONTINUOUS_EASE_OUT}`,
    referenceFocus: 'dual_fusion_full',
    recommendedShotSize: 'wide_shot',
    recommendedCameraAngle: 'Contrapicado sutil',
    recommendedCameraMovement: 'orbit',
    recommendedIntensity: 'dynamic',
    recommendedDurationSeconds: 5,
  },
  {
    number: 2,
    id: 'front_detail',
    actEs: 'Acto I · Presencia y exteriores',
    shortLabelEs: 'Detalle parte de adelante',
    titleEs: 'Plano detalle de la parte de adelante (moto)',
    directorBriefEs:
      `Plano detalle diagonal dramático del frente de la motocicleta en el hangar blanco R&D vacío: nariz monocasco cerrada, faro delantero LED rectangular blanco multi-elemento (óptica LED pura sin texto dentro de la luz), placa negra mate texturizada empotrada justo debajo del faro con el nombre del producto "${SONY_PRODUCT_PLACEHOLDER}", rejillas acústicas y emblema SONY metálico en el carenado de la horquilla. Animación: acercamiento continuo suave hacia el frente inmóvil.`,
    directorSpecEn:
      `High-impact low-diagonal close-up isolating the sculpted front nose of the 100% enclosed concept motorcycle inside the empty bright white industrial R&D workshop hangar (zero other vehicles in the background): monolithic bullet-nose aero fairing with razor-precise flush seams, a clean bright white rectangular multi-element LED headlight bar inset flush into the upper nose (pure white LED optics with zero text inside the light), a recessed dark matte textured badge plate positioned directly underneath the headlight displaying crisp "${SONY_PRODUCT_PLACEHOLDER}" typography, recessed copper-metallic Sony acoustic micro-grilles, CNC titanium hex fasteners, and crisp machined metallic SONY wordmark embossed on the front fork shroud.`,
    compositionEn:
      'Dynamic tight 3/4 diagonal vertical 9:16 framing cutting dramatically across the aerodynamic nose profile with shallow depth of field melting the empty bright white workshop walls, steel columns, and green exit sign into crisp bokeh.',
    lightingEn:
      'Crisp cool-neutral overhead linear LED workshop light strips skimming cleanly across the curved matte front shell, catching brushed gunmetal edges, copper acoustic perforations, and subtle smoked-glass speculars.',
    cameraNotesEn: `In one continuous, uninterrupted shot, the camera moves smoothly forward along a gentle curve closer to the front headlight and nose of the parked custom concept motorcycle, ${CONTINUOUS_EASE_OUT}`,
    referenceFocus: 'vehicle_aero_with_sony_finish',
    recommendedShotSize: 'close_up',
    recommendedCameraAngle: 'Contrapicado sutil',
    recommendedCameraMovement: 'dolly_in',
    recommendedIntensity: 'dynamic',
    recommendedDurationSeconds: 5,
  },
  {
    number: 3,
    id: 'rear_detail',
    actEs: 'Acto I · Presencia y exteriores',
    shortLabelEs: 'Detalle parte de atrás',
    titleEs: 'Plano detalle de la parte de atrás (moto)',
    directorBriefEs:
      'Plano detalle dramático 3/4 de la parte trasera de la motocicleta en el hangar blanco R&D: colín monocasco 100% cerrado y esculpido, firma lumínica trasera LED ahumada al ras, cubierta aero sólida en la rueda trasera y reflejos en el piso epóxico gris. Animación: tracking lateral que arranca lento y acelera en un barrido envolvente alrededor del colín inmóvil.',
    directorSpecEn:
      'Dramatic angled rear three-quarter close-up showcasing the fully enclosed tail section of the concept motorcycle inside the bright white R&D workshop hangar: seamless armored matte-obsidian tail cowl with zero under-seat gap, flush glowing crimson-smoked rear LED light blade, recessed flush aero exhaust vents, oversized solid matte-polymer Sony shroud encasing the rear wheel planted on the glossy light-gray epoxy floor, subtle CNC fasteners, and refined metallic Sony industrial markings.',
    compositionEn:
      'Tight sculptural diagonal 9:16 framing emphasizing the aggressive rear tail taper, solid enclosed rear wheel volume, soft glossy epoxy floor reflections, and clean white workshop bay architecture softly blurred behind.',
    lightingEn:
      'Crisp cool-neutral overhead linear LED bay lights grazing the sculpted rear armor bevels paired with subtle warm crimson bounce from the flush rear LED blade along the matte polymer surfaces and epoxy floor.',
    cameraNotesEn: `In one continuous, uninterrupted shot, the camera glides smoothly forward and slightly upward along a gentle curve closer to the rear exhaust, glowing tail light, and sculpted tail section of the parked custom concept motorcycle, ${CONTINUOUS_EASE_OUT}`,
    referenceFocus: 'vehicle_aero_with_sony_finish',
    recommendedShotSize: 'close_up',
    recommendedCameraAngle: 'Contrapicado sutil',
    recommendedCameraMovement: 'dolly_in',
    recommendedIntensity: 'dynamic',
    recommendedDurationSeconds: 5,
  },
  {
    number: 4,
    id: 'interior_console_steering',
    actEs: 'Acto II · Interior, consola y mandos',
    shortLabelEs: 'Interior: consola y manubrio',
    titleEs: 'Plano detalle del interior hacia consola y manubrio',
    directorBriefEs:
      'Plano editorial dramático en ángulo 3/4 elevado desde el puesto del piloto mostrando JUNTOS la consola táctil Sony empotrada en el tanque (diales moleteados, sliders, pantalla micro-OLED con bisel rojo/ámbar y logo SONY) y el manubrio clip-on con el hangar blanco R&D desenfocado al frente. Animación: dolly-in diagonal que arranca contenido y acelera en un empuje preciso hacia el manubrio.',
    directorSpecEn:
      'Dramatic editorial three-quarter over-the-tank close-up looking down into the motorcycle rider cockpit inside the bright white industrial R&D workshop hangar showing BOTH the recessed Sony tactile control console mounted flush into the sculpted matte-obsidian upper tank spine (machined knurled rotary dials, grooved tactile sliders, crimson-rimmed micro-OLED telemetry display, crisp SONY metallic wordmark) AND the CNC triple-clamp clip-on handlebars, switchgear pods, machined levers, and curved enclosed front aero hood with the clean white workshop walls and overhead LED strips softly blurred ahead.',
    compositionEn:
      'Dynamic off-axis diagonal 9:16 editorial angle (never flat symmetrical straight-on) stacking the tactile Sony tank console in crisp foreground-midground while leading the eye forward across the clip-on handlebars and curved cowl toward the bright white R&D hangar bokeh.',
    lightingEn:
      'Crisp cool-neutral overhead linear LED workshop light strips raking across the knurled aluminum dials, brushed dark polymer ridges, crimson anodized console bezel, and subtle glowing micro-OLED waveform readout.',
    cameraNotesEn: `In one continuous, uninterrupted shot, the camera glides smoothly forward along a gentle curve over the recessed tank console toward the handlebars of the parked custom concept motorcycle, ${CONTINUOUS_EASE_OUT}`,
    referenceFocus: 'sony_hardware_hero_integration',
    recommendedShotSize: 'close_up',
    recommendedCameraAngle: 'Picado sutil',
    recommendedCameraMovement: 'dolly_in',
    recommendedIntensity: 'moderate',
    recommendedDurationSeconds: 5,
  },
  {
    number: 5,
    id: 'console_detail',
    actEs: 'Acto II · Interior, consola y mandos',
    shortLabelEs: 'Detalle de la consola Sony',
    titleEs: 'Plano detalle de la consola de la motocicleta',
    directorBriefEs:
      'Plano macro táctil en ángulo oblicuo dramático exclusivamente sobre la consola Sony del tanque (idéntica a Escena 04): diales metálicos moleteados, sliders físicos, botones táctiles, pantalla micro-OLED iluminada, tornillos CNC y marca SONY en relieve. Animación: barrido macro energético que frena suavemente sobre el logo SONY y los diales.',
    directorSpecEn:
      'Ultra-tactile angled macro photograph isolating the EXACT recessed Sony tank control console from the cockpit: precision knurled anodized aluminum rotary knobs, recessed tactile ribbed sliders, crisp white micro-engraved labels, thin anodized crimson trim ring, softly glowing dark micro-OLED audio/drive telemetry screen, recessed hex fasteners, and razor-sharp machined metallic SONY wordmark set into matte-obsidian polymer.',
    compositionEn:
      'Intimate diagonal macro 9:16 composition with dramatic shallow depth of field (f/2.0), keeping the metallic SONY badge, knurled dials, and OLED screen tack-sharp while the outer handlebars and bright white R&D workshop melt into crisp bokeh.',
    lightingEn:
      'Crisp cool-neutral overhead linear LED workshop light strips catching every micro-knurl on the rotary knobs, beveled edges of the tactile buttons, and clean studio reflection across the dark micro-OLED display.',
    cameraNotesEn: `In one continuous, uninterrupted shot, the camera glides smoothly along a tight curved macro path across the console dials and settles centered on the micro-OLED display and SONY badge, ${CONTINUOUS_EASE_OUT}`,
    referenceFocus: 'sony_hardware_hero_integration',
    recommendedShotSize: 'extreme_close_up',
    recommendedCameraAngle: 'Picado sutil',
    recommendedCameraMovement: 'tracking',
    recommendedIntensity: 'moderate',
    recommendedDurationSeconds: 5,
  },
  {
    number: 6,
    id: 'steering_handlebar_detail',
    actEs: 'Acto II · Interior, consola y mandos',
    shortLabelEs: 'Macro amortiguador trasero',
    titleEs: 'Extreme Close-Up macro del amortiguador trasero (moto)',
    directorBriefEs:
      'Extreme Close-Up macro ultra cerrado (100mm Macro, f/2.0) enfocado EXCLUSIVAMENTE en el amortiguador trasero (monoshock) de la rueda trasera de la motocicleta: resorte helicoidal metálico anodizado con anillos CNC de precarga mecanizados, vástago hidráulico pulido, cuerpo/depósito de compresión y anclajes forjados con pernos hexagonales acoplados al basculante negro mate; el hombro del neumático trasero ancho, el disco sólido de la rueda trasera, el borde del escape bajo el colín y el hangar blanco R&D quedan suavemente desenfocados en bokeh al fondo. Animación: desplazamiento macro continuo y suave rodeando el amortiguador trasero inmóvil.',
    directorSpecEn:
      'Ultra-tight macro extreme close-up photograph isolating the motorcycle’s exposed rear wheel coilover monoshock absorber in razor-sharp foreground focus: heavy-duty metallic anodized helical suspension coil spring matching the motorcycle’s exact accent finish, CNC-machined threaded preload adjustment collars and knurled lock rings, precision hydraulic damper body and polished metallic piston shaft, forged billet upper and lower clevis mounts with hex socket pivot bolts, braided hydraulic line, and the bolted matte-black billet rear swingarm linkage directly beneath; the wide rear tire shoulder, solid rear wheel disc hub, matte-black rear subframe, under-tail exhaust tip edge, and bright white R&D workshop hangar floor and walls fall softly out of focus in creamy shallow-depth-of-field background bokeh.',
    compositionEn:
      'Razor-sharp vertical 9:16 macro extreme close-up (100mm macro, ultra-shallow depth of field f/2.0) filling ~75% of the frame with the diagonal rear wheel coilover monoshock spring, CNC preload collars, hydraulic damper body, and billet swingarm mount — keeping the wide rear tire, under-tail exhaust, and white hangar softly blurred in background bokeh with zero pull-back.',
    lightingEn:
      'Clean cool-neutral overhead linear LED workshop light strips catching crisp specular highlights along the anodized helical coil spring coils, knurled CNC preload collars, polished hydraulic damper shaft, chamfered billet swingarm bevels, and matte chassis bolts.',
    cameraNotesEn: `In one continuous, uninterrupted shot, the camera moves smoothly along a tight gentle curved macro path around the rear wheel coilover shock absorber and swingarm linkage of the parked custom concept motorcycle, ${CONTINUOUS_EASE_OUT}`,
    referenceFocus: 'vehicle_aero_with_sony_finish',
    recommendedShotSize: 'extreme_close_up',
    recommendedCameraAngle: 'Nivel de ojos',
    recommendedCameraMovement: 'dolly_in',
    recommendedIntensity: 'moderate',
    recommendedDurationSeconds: 5,
  },
  {
    number: 7,
    id: 'low_angle_front_wheel',
    actEs: 'Acto III · Ángulos dramáticos de cierre',
    shortLabelEs: 'Contrapicado llanta delantera',
    titleEs: 'Plano contrapicado desde la llanta delantera (moto)',
    directorBriefEs:
      `Plano contrapicado extremo a ras del piso epóxico gris brillante mirando hacia arriba desde la llanta delantera y su cubierta aero sólida esculpida estilo Sony hacia la imponente nariz monocasco (faro LED rectangular blanco y placa "${SONY_PRODUCT_PLACEHOLDER}" debajo) y las filas de luces LED lineales del techo del hangar blanco R&D. Animación: curva baja continua de cámara rodeando el frente de la moto inmóvil.`,
    directorSpecEn:
      `Bold ground-hugging extreme low-angle photograph looking dramatically UP from the grooved front tire resting on the glossy light-gray sealed epoxy floor (with crisp mirror reflections and faint faded yellow safety stripe) and oversized solid matte-polymer Sony aerodynamic wheel shroud along the towering enclosed monolithic bullet-nose fairing — featuring its clean bright white rectangular multi-element LED headlight bar and recessed dark matte badge plate directly underneath reading "${SONY_PRODUCT_PLACEHOLDER}", plus embossed metallic SONY branding on the fork shroud — toward the bright white painted ceiling beams and overhead linear industrial LED bay light strips; highlight the circular Sony shell bevels, recessed copper acoustic vent, grounded black floor cable, and heroic foreshortened perspective.`,
    compositionEn:
      'Dramatic worm’s-eye vertical 9:16 composition anchored by the massive enclosed front wheel and glossy epoxy floor reflections in the lower foreground, sweeping boldly upward along the matte armored nose into the clean white workshop beams and linear LED ceiling strips.',
    lightingEn:
      'Crisp bright cool-neutral overhead linear LED bay light strips creating clean specular rims along the matte front wheel disc, rubber tire shoulders, and overhanging sculpted nose against the bright clinical white hangar ceiling.',
    cameraNotesEn: `In one continuous, uninterrupted shot, the camera glides smoothly at a low angle along a gentle curve around the front three-quarter view of the parked custom concept motorcycle keeping the front headlight and lower nose in view, ${CONTINUOUS_EASE_OUT}`,
    referenceFocus: 'vehicle_aero_with_sony_finish',
    recommendedShotSize: 'close_up',
    recommendedCameraAngle: 'Contrapicado',
    recommendedCameraMovement: 'orbit',
    recommendedIntensity: 'dynamic',
    recommendedDurationSeconds: 5,
  },
  {
    number: 8,
    id: 'overhead_rear_view',
    actEs: 'Acto III · Ángulos dramáticos de cierre',
    shortLabelEs: 'Órbita elevada de cierre',
    titleEs: 'Órbita elevada alrededor de la motocicleta (cierre)',
    directorBriefEs:
      'Plano arquitectónico elevado mirando desde arriba hacia la parte trasera de la motocicleta sobre el piso epóxico gris semibrillante con línea amarilla de seguridad. Animación: ÓRBITA energética de cámara girando 90–120° alrededor de la motocicleta completamente INMÓVIL (arranca lento y acelera en un giro cinematográfico fluido con paralaje 3D, sin mover ni rodar jamás la moto).',
    directorSpecEn:
      'Monumental high overhead three-quarter top-down photograph looking steeply down onto the rear section of the 100% enclosed concept motorcycle parked on the smooth semi-gloss light-gray sealed epoxy floor of the bright white R&D workshop hangar: showcasing the unbroken sculptural spine flowing from the upper tank console across the flush seat contour into the tapered matte-obsidian enclosed tail cowl, flush glowing rear LED slit, solid shrouded rear wheel, soft epoxy mirror reflections, subtle scuffs, and the graphic faint faded yellow floor safety line.',
    compositionEn:
      'Striking high-angle architectural 9:16 vertical composition framing the motorcycle rear silhouette off-center on a bold diagonal across the smooth light-gray epoxy floor, faint yellow safety stripe, and soft ceiling light reflections.',
    lightingEn:
      'Bright cool-neutral overhead linear LED workshop light strips casting grounded dark contact shadows beneath the motorcycle while tracing a clean bright specular ridge down the entire matte-obsidian dorsal spine and glossy epoxy floor.',
    cameraNotesEn: `In one continuous, uninterrupted shot, the camera glides smoothly closer and slightly higher along a gentle curve staying behind the rear three-quarter angle of the parked custom concept motorcycle, ${CONTINUOUS_EASE_OUT}`,
    referenceFocus: 'dual_fusion_full',
    recommendedShotSize: 'wide_shot',
    recommendedCameraAngle: 'Cenital',
    recommendedCameraMovement: 'orbit',
    recommendedIntensity: 'dynamic',
    recommendedDurationSeconds: 6,
  },
];

/**
 * Canonical 8-scene Hyper-Realistic AUTOMOBILE (CAR) Hi-Tech × Sony Blueprint (Scenes 01 -> 08).
 * 100% car-exclusive anatomy (zero motorcycle words) with energetic commercial speed-ramped camera moves
 * and 100% bolted-stationary vehicle discipline.
 */
export const TECH_VEHICLE_CAR_TEMPLATE: readonly TechVehicleTemplateSlot[] = [
  {
    number: 1,
    id: 'hero_general_wide',
    actEs: 'Acto I · Presencia y exteriores',
    shortLabelEs: 'Plano general auto',
    titleEs: 'Plano general del automóvil hi-tech',
    directorBriefEs:
      `Plano general 3/4 de alto impacto del automóvil ultra hi-tech 100% CERRADO (carrocería monolítica en cuña, cabina de vidrio oscuro al ras, rines aero sólidos Sony, faro delantero LED rectangular blanco multi-elemento con placa negra mate texturizada debajo leyendo "${SONY_PRODUCT_PLACEHOLDER}") TOTALMENTE SOLO en un hangar blanco R&D limpio y vacío (sin ningún otro vehículo al fondo), con piso epóxico gris brillante, línea amarilla de seguridad y luces LED lineales en el techo. Animación: curva continua suave de cámara hacia el frente 3/4 del auto inmóvil.`,
    directorSpecEn:
      `Dramatic editorial low-three-quarter full-body hero photograph of a 100% fully enclosed ultra-hi-tech Neo-Tokyo / Syd Mead aerodynamic wedge concept car standing completely alone inside an empty clean bright white industrial R&D workshop hangar (ZERO other vehicles, trucks, or vans anywhere in the background) on a smooth semi-gloss light-gray sealed epoxy floor with soft mirror reflections, subtle workshop scuffs, a faint faded yellow floor safety stripe, and black floor power cables; painted white paneled walls, vertical white steel I-beam columns, white service door with glowing green emergency exit sign, and overhead linear LED bay light strips; seamless matte-obsidian and anodized composite bodywork with flush darkened glass canopy (zero exterior mirrors, zero protruding door handles), oversized solid flat matte-polymer Sony aero wheel covers, a clean bright white rectangular multi-element LED headlight bar inset flush into the front nose with a recessed dark matte textured badge plate directly underneath displaying "${SONY_PRODUCT_PLACEHOLDER}", recessed copper acoustic vents, and machined metallic SONY typography.`,
    compositionEn:
      'Bold diagonal 3/4 vertical 9:16 editorial framing with crisp reflections and the faint yellow floor safety line anchoring the ultra-low heroic automotive stance, strong foreground depth, and uncluttered bright white architectural workshop columns and overhead linear LED bay lights behind.',
    lightingEn:
      'Bright cool-neutral (~5600K) overhead linear industrial LED workshop bay light strips acting as crisp studio softboxes, carving clean elongated specular highlights along the monolithic wedge bodywork, darkened glass canopy, and smooth semi-gloss light-gray epoxy floor reflections.',
    cameraNotesEn: `In one continuous, uninterrupted shot, the camera glides smoothly forward along a gentle curve toward the front three-quarter angle of the parked custom concept car at low eye level, ${CONTINUOUS_EASE_OUT}`,
    referenceFocus: 'dual_fusion_full',
    recommendedShotSize: 'wide_shot',
    recommendedCameraAngle: 'Contrapicado sutil',
    recommendedCameraMovement: 'orbit',
    recommendedIntensity: 'dynamic',
    recommendedDurationSeconds: 5,
  },
  {
    number: 2,
    id: 'front_detail',
    actEs: 'Acto I · Presencia y exteriores',
    shortLabelEs: 'Detalle parte de adelante',
    titleEs: 'Plano detalle de la parte de adelante (auto)',
    directorBriefEs:
      `Plano detalle diagonal dramático del frente del automóvil en el hangar blanco R&D vacío: morro monolítico en cuña 100% cerrado, splitter aerodinámico, faro LED rectangular blanco multi-elemento con placa negra mate texturizada justo debajo leyendo "${SONY_PRODUCT_PLACEHOLDER}", rejillas acústicas y emblema SONY mecanizado. Animación: acercamiento continuo suave frente al morro inmóvil.`,
    directorSpecEn:
      `High-impact low-diagonal close-up isolating the sculpted front fascia of the 100% enclosed concept car inside the empty bright white industrial R&D workshop hangar (zero other vehicles in the background): ultra-low monolithic wedge nose and matte-composite front splitter with razor-precise flush seams, a clean bright white rectangular multi-element LED headlight bar (pure white LED optics with zero text inside the light), a recessed dark matte textured badge plate directly underneath the headlight displaying crisp "${SONY_PRODUCT_PLACEHOLDER}" typography, recessed copper-metallic Sony acoustic intake grilles, CNC titanium fasteners, and crisp machined metallic SONY wordmark embossed into the nose panel.`,
    compositionEn:
      'Dynamic tight 3/4 diagonal vertical 9:16 framing cutting dramatically across the low aerodynamic front splitter and LED light blade with shallow depth of field melting the empty bright white workshop walls, steel columns, and green exit sign into crisp bokeh.',
    lightingEn:
      'Crisp cool-neutral overhead linear LED workshop light strips skimming cleanly across the crisp wedge hood planes, catching brushed gunmetal vents, copper acoustic perforations, and subtle smoked-glass speculars.',
    cameraNotesEn: `In one continuous, uninterrupted shot, the camera moves smoothly forward along a gentle curve closer to the front light blade and wedge nose of the parked custom concept car, ${CONTINUOUS_EASE_OUT}`,
    referenceFocus: 'vehicle_aero_with_sony_finish',
    recommendedShotSize: 'close_up',
    recommendedCameraAngle: 'Contrapicado sutil',
    recommendedCameraMovement: 'dolly_in',
    recommendedIntensity: 'dynamic',
    recommendedDurationSeconds: 5,
  },
  {
    number: 3,
    id: 'rear_detail',
    actEs: 'Acto I · Presencia y exteriores',
    shortLabelEs: 'Detalle parte de atrás',
    titleEs: 'Plano detalle de la parte de atrás (auto)',
    directorBriefEs:
      'Plano detalle dramático 3/4 de la parte trasera del automóvil en el hangar blanco R&D: zaga monolítica cerrada, difusor aerodinámico integrado, barra lumínica trasera LED ahumada al ras, salidas empotradas y reflejos en el piso epóxico gris. Animación: tracking lateral que arranca lento y acelera en un barrido envolvente alrededor de la zaga inmóvil.',
    directorSpecEn:
      'Dramatic angled rear three-quarter close-up showcasing the fully enclosed tail fascia of the concept car inside the bright white R&D workshop hangar: sculpted matte-obsidian monolithic rear deck and enclosed aerodynamic diffuser, full-width flush glowing crimson-smoked LED taillight blade, recessed flush titanium exhaust ports, solid flat matte-polymer Sony aero cover on the rear wheel planted on the glossy light-gray epoxy floor, subtle CNC fasteners, and crisp machined metallic SONY rear markings.',
    compositionEn:
      'Tight sculptural diagonal 9:16 framing emphasizing the wide rear haunches, aggressive diffuser tunnels, soft glossy epoxy floor reflections, and clean white workshop bay architecture softly blurred behind.',
    lightingEn:
      'Crisp cool-neutral overhead linear LED bay lights grazing the sculpted rear deck planes paired with subtle warm crimson bounce from the flush LED taillight blade across matte polymer, anodized diffuser fins, and epoxy floor.',
    cameraNotesEn: `In one continuous, uninterrupted shot, the camera glides smoothly forward and slightly upward along a gentle curve closer to the sculpted rear diffuser, glowing taillight blade, and tail deck of the parked custom concept car, ${CONTINUOUS_EASE_OUT}`,
    referenceFocus: 'vehicle_aero_with_sony_finish',
    recommendedShotSize: 'close_up',
    recommendedCameraAngle: 'Contrapicado sutil',
    recommendedCameraMovement: 'dolly_in',
    recommendedIntensity: 'dynamic',
    recommendedDurationSeconds: 5,
  },
  {
    number: 4,
    id: 'interior_console_steering',
    actEs: 'Acto II · Interior, consola y mandos',
    shortLabelEs: 'Interior: consola y volante',
    titleEs: 'Plano detalle del interior hacia consola y volante',
    directorBriefEs:
      'Plano editorial dramático en ángulo 3/4 dentro de la cabina del automóvil mostrando JUNTOS la consola central táctil Sony (diales moleteados, sliders, micro-OLED con bisel rojo/ámbar y logo SONY) y el volante hi-tech tipo yoke con el hangar blanco R&D desenfocado al frente. Animación: dolly-in diagonal que arranca contenido y acelera en un empuje preciso hacia el volante.',
    directorSpecEn:
      'Dramatic editorial three-quarter interior close-up inside the concept car cockpit parked in the bright white industrial R&D workshop hangar showing BOTH the recessed Sony tactile center console (machined knurled rotary dials, grooved tactile sliders, crimson-rimmed micro-OLED telemetry display, crisp metallic SONY wordmark) AND the sculpted futuristic yoke steering wheel, billet paddle shifters, dark Alcantara dashboard, and sleek darkened glass cockpit framing with the bright white workshop walls softly blurred outside.',
    compositionEn:
      'Dynamic off-axis diagonal 9:16 editorial interior angle (never flat symmetrical straight-on) anchoring the Sony center console in crisp foreground-midground while leading diagonally across the ergonomic yoke steering wheel and cockpit binnacle.',
    lightingEn:
      'Crisp cool-neutral overhead linear LED workshop light strips filtering cleanly through the darkened canopy across knurled aluminum dials, matte polymer console trim, stitched dark Alcantara surfaces, and subtle glowing micro-OLED telemetry.',
    cameraNotesEn: `In one continuous, uninterrupted shot, the camera glides smoothly forward along a gentle curve over the recessed center console toward the steering wheel inside the parked custom concept car, ${CONTINUOUS_EASE_OUT}`,
    referenceFocus: 'sony_hardware_hero_integration',
    recommendedShotSize: 'close_up',
    recommendedCameraAngle: 'Picado sutil',
    recommendedCameraMovement: 'dolly_in',
    recommendedIntensity: 'moderate',
    recommendedDurationSeconds: 5,
  },
  {
    number: 5,
    id: 'console_detail',
    actEs: 'Acto II · Interior, consola y mandos',
    shortLabelEs: 'Detalle de la consola Sony',
    titleEs: 'Plano detalle de la consola central del automóvil',
    directorBriefEs:
      'Plano macro táctil en ángulo oblicuo dramático exclusivamente sobre la consola central Sony del automóvil (idéntica a Escena 04): diales metálicos moleteados, sliders físicos, botones táctiles, pantalla micro-OLED iluminada, tornillos CNC y marca SONY en relieve. Animación: barrido macro energético que frena suavemente sobre el logo SONY y los diales.',
    directorSpecEn:
      'Ultra-tactile angled macro photograph isolating the EXACT recessed Sony automotive center console from the cabin: precision knurled anodized aluminum rotary knobs, recessed tactile ribbed sliders, crisp micro-engraved control labels, thin anodized crimson bezel, softly glowing dark micro-OLED audio/drive telemetry screen, recessed hex fasteners, and razor-sharp machined metallic SONY wordmark set into matte-obsidian polymer.',
    compositionEn:
      'Intimate diagonal macro 9:16 composition with dramatic shallow depth of field (f/2.0), keeping the metallic SONY badge, knurled dials, and OLED screen tack-sharp while the outer dashboard melts into crisp bokeh.',
    lightingEn:
      'Crisp cool-neutral overhead linear LED workshop light strips catching every micro-knurl on the rotary knobs, beveled edges of the tactile buttons, and clean studio reflection across the dark micro-OLED display.',
    cameraNotesEn: `In one continuous, uninterrupted shot, the camera glides smoothly along a tight curved macro path across the console dials and settles centered on the micro-OLED display and SONY badge, ${CONTINUOUS_EASE_OUT}`,
    referenceFocus: 'sony_hardware_hero_integration',
    recommendedShotSize: 'extreme_close_up',
    recommendedCameraAngle: 'Picado sutil',
    recommendedCameraMovement: 'tracking',
    recommendedIntensity: 'moderate',
    recommendedDurationSeconds: 5,
  },
  {
    number: 6,
    id: 'steering_handlebar_detail',
    actEs: 'Acto II · Interior, consola y mandos',
    shortLabelEs: 'Extreme Close-Up volante',
    titleEs: 'Extreme Close-Up del volante del automóvil',
    directorBriefEs:
      'Extreme Close-Up macro ultra cerrado (100mm Macro, f/2.0) enfocado EXCLUSIVAMENTE en el volante tipo yoke del automóvil: empuñadura ergonómica en alcántara/polímero mate, dial táctil rotativo moleteado de pulgar estilo Sony, micro-botones empotrados y leva CNC de aluminio cepillado; la consola central Sony y el hangar blanco R&D quedan suavemente desenfocados en bokeh al fondo sin robar protagonismo. Animación: empuje macro con micro-arco y cambio de ritmo (lento -> aceleración precisa -> pausa heroica).',
    directorSpecEn:
      'Ultra-tight macro extreme close-up photograph isolating the concept car’s futuristic yoke steering wheel in razor-sharp foreground focus: contoured stitched dark Alcantara and matte-polymer grip rim, precision-knurled anodized metallic Sony-inspired thumb rotary encoder, recessed micro-tactile switchgear with crisp engraved icons, sculpted CNC brushed aluminum paddle shifter, and anodized spoke fasteners matching the prototype’s exact predominant product colors; the Sony center console rests softly blurred out of focus in the background bokeh ahead of the darkened cockpit glass and clean bright white R&D workshop hangar.',
    compositionEn:
      'Razor-sharp vertical 9:16 macro extreme close-up (100mm macro, ultra-shallow depth of field f/2.0) filling ~75% of the frame with the sculpted yoke steering wheel rim, knurled thumb rotary dial, and CNC paddle shifter along a bold diagonal — keeping the Sony center console softly blurred in background bokeh with zero pull-back.',
    lightingEn:
      'Clean cool-neutral overhead linear LED workshop light strips grazing the stitched Alcantara grain, anodized aluminum paddle chamfers, knurled metallic thumb encoder ridges, and fine micro-engraved control legends.',
    cameraNotesEn: `In one continuous, uninterrupted shot, the camera moves smoothly forward along a tight curved macro path closer to the steering wheel grip and paddle shifter inside the parked custom concept car, ${CONTINUOUS_EASE_OUT}`,
    referenceFocus: 'steering_cockpit_continuity',
    recommendedShotSize: 'extreme_close_up',
    recommendedCameraAngle: 'Picado sutil',
    recommendedCameraMovement: 'dolly_in',
    recommendedIntensity: 'moderate',
    recommendedDurationSeconds: 5,
  },
  {
    number: 7,
    id: 'low_angle_front_wheel',
    actEs: 'Acto III · Ángulos dramáticos de cierre',
    shortLabelEs: 'Contrapicado llanta delantera',
    titleEs: 'Plano contrapicado desde la llanta delantera (auto)',
    directorBriefEs:
      `Plano contrapicado extremo a ras del piso epóxico gris brillante mirando hacia arriba desde la llanta delantera y su cubierta aero sólida plana estilo Sony hacia el imponente morro en cuña (faro LED rectangular blanco y placa "${SONY_PRODUCT_PLACEHOLDER}" debajo) y las filas de luces LED lineales del techo del hangar blanco R&D. Animación: curva baja continua de cámara rodeando el frente del automóvil inmóvil.`,
    directorSpecEn:
      `Bold ground-hugging extreme low-angle photograph looking dramatically UP from the wide grooved front tire resting on the glossy light-gray sealed epoxy floor (with crisp mirror reflections and faint faded yellow safety stripe) and oversized solid flat matte-polymer Sony aerodynamic wheel cover along the sculpted front fender arch and low monolithic wedge nose — featuring its clean bright white rectangular multi-element LED headlight bar and recessed dark matte badge plate directly underneath reading "${SONY_PRODUCT_PLACEHOLDER}", plus embossed metallic SONY branding — toward the bright white painted ceiling beams and overhead linear industrial LED bay light strips; highlight circular Sony disc bevels, recessed copper aero vent, grounded black floor cable, and heroic foreshortened perspective.`,
    compositionEn:
      'Dramatic worm’s-eye vertical 9:16 composition anchored by the massive solid aero front wheel and glossy epoxy floor reflections in the lower foreground, sweeping boldly upward along the matte-obsidian fender into the clean white workshop beams and linear LED ceiling strips.',
    lightingEn:
      'Crisp bright cool-neutral overhead linear LED bay light strips creating clean specular rims along the solid matte wheel cover, wide tire shoulder, and overhanging sculpted fender against the bright clinical white hangar ceiling.',
    cameraNotesEn: `In one continuous, uninterrupted shot, the camera glides smoothly at a low angle along a gentle curve around the front three-quarter view of the parked custom concept car keeping the lower nose and front lights in view, ${CONTINUOUS_EASE_OUT}`,
    referenceFocus: 'vehicle_aero_with_sony_finish',
    recommendedShotSize: 'close_up',
    recommendedCameraAngle: 'Contrapicado',
    recommendedCameraMovement: 'orbit',
    recommendedIntensity: 'dynamic',
    recommendedDurationSeconds: 5,
  },
  {
    number: 8,
    id: 'overhead_rear_view',
    actEs: 'Acto III · Ángulos dramáticos de cierre',
    shortLabelEs: 'Órbita elevada de cierre',
    titleEs: 'Órbita elevada alrededor del automóvil (cierre)',
    directorBriefEs:
      'Plano arquitectónico elevado mirando desde arriba hacia la parte trasera del automóvil sobre el piso epóxico gris semibrillante con línea amarilla de seguridad. Animación: ÓRBITA energética de cámara girando 90–120° alrededor del automóvil completamente INMÓVIL (arranca lento y acelera en un giro cinematográfico fluido con paralaje 3D, sin mover ni rodar jamás el auto).',
    directorSpecEn:
      'Monumental high overhead three-quarter top-down photograph looking steeply down onto the rear section of the 100% enclosed concept car parked on the smooth semi-gloss light-gray sealed epoxy floor of the bright white R&D workshop hangar: showcasing the seamless darkened glass canopy flowing into the tapered matte-obsidian rear deck, flush full-width smoked rear LED blade, sculpted rear haunches, recessed aero vents, soft epoxy mirror reflections, subtle scuffs, and the graphic faint faded yellow floor safety line.',
    compositionEn:
      'Striking high-angle architectural 9:16 vertical composition framing the concept car’s wide rear silhouette off-center on a bold diagonal across the smooth light-gray epoxy floor, faint yellow safety stripe, and soft ceiling light reflections.',
    lightingEn:
      'Bright cool-neutral overhead linear LED workshop light strips casting grounded dark contact shadows beneath the car while tracing sharp clean specular planes across the darkened canopy, matte rear shoulders, and glossy epoxy floor.',
    cameraNotesEn: `In one continuous, uninterrupted shot, the camera glides smoothly closer and slightly higher along a gentle curve staying behind the rear three-quarter angle of the parked custom concept car, ${CONTINUOUS_EASE_OUT}`,
    referenceFocus: 'dual_fusion_full',
    recommendedShotSize: 'wide_shot',
    recommendedCameraAngle: 'Cenital',
    recommendedCameraMovement: 'orbit',
    recommendedIntensity: 'dynamic',
    recommendedDurationSeconds: 6,
  },
];

/** Default export kept for backwards compatibility (motorcycle blueprint). */
export const TECH_VEHICLE_DIRECTOR_TEMPLATE: readonly TechVehicleTemplateSlot[] =
  TECH_VEHICLE_MOTORCYCLE_TEMPLATE;

function materializeSlotsWithSonyProductName(
  slots: readonly TechVehicleTemplateSlot[],
  projectName?: string | null
): TechVehicleTemplateSlot[] {
  const productName = resolveTechVehicleSonyProductName(projectName);
  const replaceToken = (text: string) =>
    text.includes(SONY_PRODUCT_PLACEHOLDER)
      ? text.split(SONY_PRODUCT_PLACEHOLDER).join(productName)
      : text;
  return slots.map((slot) => ({
    ...slot,
    directorBriefEs: replaceToken(slot.directorBriefEs),
    directorSpecEn: replaceToken(slot.directorSpecEn),
    compositionEn: replaceToken(slot.compositionEn),
    lightingEn: replaceToken(slot.lightingEn),
    cameraNotesEn: replaceToken(slot.cameraNotesEn),
  }));
}

/**
 * Returns the subtype-specific 8-scene Hi-Tech Vehicle × Sony blueprint,
 * automatically injecting the canonical Sony product name (= project.name).
 */
export function getTechVehicleTemplate(
  vehicleSubtype: TechVehicleSubtype = 'motorcycle',
  projectName?: string | null
): readonly TechVehicleTemplateSlot[] {
  let base: readonly TechVehicleTemplateSlot[];
  switch (vehicleSubtype) {
    case 'car':
      base = TECH_VEHICLE_CAR_TEMPLATE;
      break;
    case 'rover':
      base = TECH_VEHICLE_ROVER_TEMPLATE;
      break;
    case 'hyper_pod':
      base = TECH_VEHICLE_HYPER_POD_TEMPLATE;
      break;
    case 'flying_craft':
      base = TECH_VEHICLE_FLYING_CRAFT_TEMPLATE;
      break;
    case 'motorcycle':
    case 'random':
    default:
      base = TECH_VEHICLE_MOTORCYCLE_TEMPLATE;
      break;
  }
  return materializeSlotsWithSonyProductName(base, projectName);
}

/**
 * Returns the Hi-Tech Vehicle × Sony blueprint slot for a given scene number (1..8).
 */
export function getTechVehicleTemplateSlot(
  sceneNumber: number,
  vehicleSubtype: TechVehicleSubtype = 'motorcycle',
  projectName?: string | null
): TechVehicleTemplateSlot | null {
  return (
    getTechVehicleTemplate(vehicleSubtype, projectName).find(
      (slot) => slot.number === sceneNumber
    ) ?? null
  );
}

/**
 * Returns the ordered sequence of slots for the requested sceneCount (4, 6, 8, or 10).
 */
export function getTechVehicleGeneratedSlots(
  sceneCount: number,
  vehicleSubtype: TechVehicleSubtype = 'motorcycle',
  projectName?: string | null
): TechVehicleTemplateSlot[] {
  const pool = [...getTechVehicleTemplate(vehicleSubtype, projectName)];
  if (sceneCount === 8) return pool;
  if (sceneCount <= 4) {
    return [
      pool[0], // 01 Plano general
      pool[1], // 02 Detalle adelante
      pool[3], // 04 Interior consola y manubrio/volante
      pool[7], // 08 Desde arriba mirando atrás
    ].slice(0, sceneCount);
  }
  if (sceneCount === 6) {
    return [
      pool[0], // 01 Plano general
      pool[1], // 02 Detalle adelante
      pool[2], // 03 Detalle atrás
      pool[3], // 04 Interior consola + manubrio/volante
      pool[4], // 05 Detalle consola
      pool[7], // 08 Desde arriba mirando atrás
    ];
  }
  if (sceneCount < 8) {
    return pool.slice(0, sceneCount);
  }
  const extraCount = sceneCount - pool.length;
  const beforeClosing = pool.slice(0, -1);
  const closing = pool[pool.length - 1];
  const extras: TechVehicleTemplateSlot[] = Array.from({ length: extraCount }, (_, i) => ({
    number: beforeClosing.length + i + 1,
    id: i % 2 === 0 ? 'front_detail' : 'console_detail',
    actEs: 'Acto II · Interior, consola y mandos',
    shortLabelEs: i % 2 === 0 ? 'Detalle carrocería extra' : 'Macro hardware Sony extra',
    titleEs:
      i % 2 === 0
        ? `Detalle aerodinámico adicional (${i + 1})`
        : `Macro táctil de acabado Sony (${i + 1})`,
    directorBriefEs:
      i % 2 === 0
        ? 'Ángulo detalle diagonal adicional de la carrocería cerrada, tomas acústicas y uniones de precisión Sony. Cámara hacia la izquierda.'
        : 'Plano macro adicional de botones, diales, rejillas y tipografía metálica SONY integrada. Cámara hacia la izquierda.',
    directorSpecEn:
      i % 2 === 0
        ? 'Fresh tight diagonal close-up isolating sculpted air vents, flush armor panel seams, and machined titanium fasteners finished in the Sony material language.'
        : 'Fresh shallow-focus angled macro isolating tactile switches, acoustic perforations, brushed metal badges, and recessed Sony hardware details.',
    compositionEn:
      'Dynamic diagonal 9:16 editorial close-up with rich shallow depth of field and high-contrast graphic geometry.',
    lightingEn:
      'Crisp cool-neutral overhead linear LED workshop light strips grazing matte-obsidian curves and brushed metal bevels with clean rim highlights.',
    cameraNotesEn: `In one continuous, uninterrupted shot, the camera glides smoothly along a gentle curved path across the sculpted industrial detail of the parked custom concept vehicle, ${CONTINUOUS_EASE_OUT}`,
    referenceFocus:
      i % 2 === 0 ? 'vehicle_aero_with_sony_finish' : 'sony_hardware_hero_integration',
    recommendedShotSize: i % 2 === 0 ? 'close_up' : 'extreme_close_up',
    recommendedCameraAngle: 'Contrapicado sutil',
    recommendedCameraMovement: i % 2 === 0 ? 'tracking' : 'dolly_in',
    recommendedIntensity: 'dynamic',
    recommendedDurationSeconds: 5,
  }));
  return [...beforeClosing, ...extras, closing];
}

/**
 * Builds the concise Spanish + English blueprint specification passed to Gemini
 * in `/api/gemini/bootstrap-project` for `tech_vehicle` productions.
 */
export function buildTechVehicleTemplatePromptSpec(
  sceneCount: number,
  vehicleSubtype: TechVehicleSubtype = 'motorcycle',
  projectName?: string | null
): string {
  const sonyProductName = resolveTechVehicleSonyProductName(projectName);
  const slots = getTechVehicleGeneratedSlots(sceneCount, vehicleSubtype, projectName);
  const label = vehicleSubtype === 'car' ? 'AUTOMÓVIL 100% CERRADO' : 'MOTOCICLETA 100% CERRADA';
  const lines = [
    `PLANTILLA MAESTRA DE DIRECCIÓN — ${label} HI-TECH × SONY "${sonyProductName}" (HIPERREALISTA · 9:16 · CÁMARA CONTINUA CON VEHÍCULO 100% INMÓVIL · SIN AUDIO):`,
    `- REGLA DE PRODUCTO SONY Y FRENTE: El nombre del producto Sony del proyecto es siempre "${sonyProductName}". El frente del vehículo lleva un faro LED rectangular blanco multi-elemento limpio (sin texto dentro de la luz) y una placa negra mate texturizada empotrada justo debajo del faro con el nombre "${sonyProductName}".`,
    `- Genera EXACTAMENTE ${slots.length} escenas con encuadres editoriales dramáticos (NUNCA planos frontales sosos ni simétricos planos), movimiento de cámara continuo y suave alrededor del vehículo 100% INMÓVIL:`,
  ];

  slots.forEach((slot, idx) => {
    const seqNum = String(idx + 1).padStart(2, '0');
    const focusTag =
      slot.referenceFocus === 'dual_fusion_full'
        ? '[FUSIÓN COMPLETA: silueta cerrada 100% del vehículo Ref 1 + diseño industrial Sony Ref 2]'
        : slot.referenceFocus === 'sony_hardware_hero_integration'
          ? '[HÉROE SONY INTEGRADO: consola táctil con diales, sliders, micro-OLED y logo SONY físicamente integrados]'
          : slot.referenceFocus === 'steering_cockpit_continuity'
            ? '[CONTINUIDAD MANDOS: mismo manubrio/volante y controles que Escena 04]'
            : '[DETALLE AERO / RUEDA: ángulo diagonal dramático de carrocería cerrada o rueda carenada Sony]';
    lines.push(
      `  Escena ${seqNum} (${slot.shortLabelEs}) ${focusTag}: ${slot.directorBriefEs} | shotSize: "${slot.recommendedShotSize}", cameraAngle: "${slot.recommendedCameraAngle}", cameraMovement: "${slot.recommendedCameraMovement}", intensity: "${slot.recommendedIntensity}", durationSeconds: ${slot.recommendedDurationSeconds}.`
    );
  });

  return lines.join('\n');
}

/**
 * Identifies whether a VisualReference is a promoted 9:16 fused Hero prototype
 * from a `tech_vehicle` project (Scene 01 approved frame).
 */
export function isTechVehicleHeroReference(ref: VisualReference): boolean {
  return (
    ref.category === 'approved_scenes' &&
    /hero\s*9:16|prototipo\s+fusionado|veh[ií]culo\s*[×x]\s*sony|storyboard\s+esc\.\s*01\b/i.test(
      `${ref.name} ${ref.description}`
    )
  );
}

/**
 * Identifies whether a VisualReference is a promoted Storyboard continuity frame
 * from a specific `tech_vehicle` detail/interior scene (e.g. Esc. 02..08).
 */
export function getTechVehicleStoryboardRefSceneNumber(ref: VisualReference): number | null {
  if (ref.category !== 'approved_scenes') return null;
  const match = `${ref.name} ${ref.description}`.match(
    /(?:storyboard\s+esc\.|escena)\s*0?(\d{1,2})\b/i
  );
  if (!match) return null;
  const num = Number(match[1]);
  return Number.isFinite(num) && num >= 1 && num <= 12 ? num : null;
}

/**
 * Finds the active image version of a scene (explicit activeVersionId or latest uploaded).
 */
function getActiveSceneVersion(scene: Scene): SceneImageVersion | null {
  if (!scene.versions || scene.versions.length === 0) return null;
  if (scene.activeVersionId) {
    const found = scene.versions.find((v) => v.id === scene.activeVersionId);
    if (found) return found;
  }
  return scene.versions[scene.versions.length - 1] ?? null;
}

/**
 * Pure 1-click workflow for `tech_vehicle` projects:
 * Promotes Scene 01's generated 9:16 fused vehicle image into the Reference Library
 * (or reuses its existing promoted reference if already promoted), marks Scene 01 approved,
 * and syncs Storyboard continuity across all follow-up scenes (Scenes 02..N) while keeping
 * the Sony Product reference attached for crisp hardware/logo/material detail.
 */
export function applyTechVehicleHeroToFollowupScenes(
  project: Project,
  heroScene: Scene,
  heroVersion: SceneImageVersion,
  now: number = Date.now()
): {
  updatedProject: Project;
  heroRef: VisualReference;
  updatedSceneCount: number;
} {
  const existingPromoted = heroVersion.promotedToReferenceId
    ? project.references.find((r) => r.id === heroVersion.promotedToReferenceId && !r.archived)
    : undefined;

  const heroRef: VisualReference = existingPromoted ?? {
    id: `ref_hero_tech_${now}_${Math.random().toString(36).slice(2, 6)}`,
    category: 'approved_scenes',
    role: 'architecture',
    name: `Hero 9:16 Vehículo × Sony — Escena ${String(heroScene.number).padStart(2, '0')} (${heroVersion.label})`,
    description:
      heroVersion.notes?.trim() ||
      'Imagen Hero 9:16 aprobada del prototipo ya fusionado (vehículo + producto Sony): ancla maestra de continuidad de carrocería, proporciones, acabados y hangar para Escenas 02–08.',
    priority: 5,
    dataUrl: heroVersion.dataUrl,
    fileName: heroVersion.fileName,
    mimeType: 'image/jpeg',
    uploadedAt: now,
  };

  const nextReferences = existingPromoted
    ? project.references.map((r) =>
        r.id === existingPromoted.id
          ? {
              ...r,
              role: 'architecture' as const,
              priority: 5 as const,
              dataUrl: heroVersion.dataUrl,
              name: isTechVehicleHeroReference(r)
                ? r.name
                : `Hero 9:16 Vehículo × Sony — Escena ${String(heroScene.number).padStart(2, '0')} (${heroVersion.label})`,
            }
          : r
      )
    : [heroRef, ...project.references];

  const rawMasterIds = new Set(
    nextReferences
      .filter((r) => r.id !== heroRef.id && r.category === 'master')
      .map((r) => r.id)
  );
  const olderHeroIds = new Set(
    nextReferences
      .filter((r) => r.id !== heroRef.id && isTechVehicleHeroReference(r))
      .map((r) => r.id)
  );
  const sonyRef = nextReferences.find(
    (r) =>
      !r.archived &&
      r.id !== heroRef.id &&
      (r.category === 'tech_props' ||
        (!rawMasterIds.has(r.id) &&
          !olderHeroIds.has(r.id) &&
          r.category !== 'approved_scenes' &&
          /sony|producto|aud[ií]fonos|walkman|cd|hardware/i.test(`${r.name} ${r.description}`)))
  );

  let updatedSceneCount = 0;

  const nextScenes = project.scenes.map((scene) => {
    if (scene.id === heroScene.id) {
      return {
        ...scene,
        status: 'approved' as const,
        activeVersionId: heroVersion.id,
        versions: scene.versions.map((v) =>
          v.id === heroVersion.id ? { ...v, promotedToReferenceId: heroRef.id } : v
        ),
      };
    }

    if (scene.number <= heroScene.number) {
      return scene;
    }

    updatedSceneCount += 1;
    const preservedExtraIds = scene.selectedReferenceIds.filter(
      (id) =>
        id !== heroRef.id &&
        id !== sonyRef?.id &&
        !rawMasterIds.has(id) &&
        !olderHeroIds.has(id)
    );

    const nextSelectedIds = [
      heroRef.id,
      ...(sonyRef ? [sonyRef.id] : []),
      ...preservedExtraIds,
    ];

    const nextControls = { ...(scene.referenceControls ?? {}) };
    rawMasterIds.forEach((id) => {
      delete nextControls[id];
    });
    olderHeroIds.forEach((id) => {
      delete nextControls[id];
    });
    nextControls[heroRef.id] = {
      role: 'visual_continuity',
      priority: 'high',
      instructions:
        'Prototipo Hero 9:16 aprobado: conservar exactamente esta carrocería, proporciones, acabados y hangar blanco R&D de piso epóxico gris desde el ángulo propio de esta escena.',
    };

    return {
      ...scene,
      selectedReferenceIds: nextSelectedIds,
      referenceControls: nextControls,
      continuity: {
        ...scene.continuity,
        comparedReferenceId: heroRef.id,
      },
    };
  });

  const baseUpdated: Project = {
    ...project,
    coverImageUrl: heroVersion.dataUrl || project.coverImageUrl,
    references: nextReferences,
    scenes: nextScenes,
    updatedAt: now,
  };

  // Also chain any already-loaded sibling Storyboard detail scenes (e.g. Esc 04 <-> Esc 05 <-> Esc 06)
  const synced = syncTechVehicleStoryboardContinuity(baseUpdated, now);

  return {
    updatedProject: synced.updatedProject,
    heroRef,
    updatedSceneCount,
  };
}

/**
 * Full Storyboard Continuity Chaining for `tech_vehicle` projects!
 * Promotes every loaded Storyboard scene image (Esc 01..08) into reusable continuity anchors
 * and wires the exact visual dependency chain across all scenes so nothing ever loses continuity:
 * - Esc 01 (Hero) -> anchors Esc 02, 03, 04, 07, 08 (and Esc 05/06 fallback)
 * - Esc 02 (Front) -> co-anchors Esc 07 (Contrapicado llanta delantera)
 * - Esc 03 (Rear) -> co-anchors Esc 08 (Desde arriba mirando atrás)
 * - Esc 04 (Interior consola + manubrio/volante) <-> Esc 05 (Consola) <-> Esc 06 (Manubrio/volante)
 *   cross-anchor each other so the exact Sony console hardware, dials, screen & steering stay 100% IDENTICAL!
 */
export function syncTechVehicleStoryboardContinuity(
  project: Project,
  now: number = Date.now()
): {
  updatedProject: Project;
  anchoredSceneNumbers: number[];
  linkedSceneCount: number;
} {
  if (project.productionType !== 'tech_vehicle') {
    return { updatedProject: project, anchoredSceneNumbers: [], linkedSceneCount: 0 };
  }

  let nextReferences = [...project.references];
  const sceneAnchorRefByNumber = new Map<number, VisualReference>();

  // Step 1: Promote/refresh active image version of every scene that has a loaded Storyboard image
  const updatedScenesWithPromotedVersions = project.scenes.map((scene) => {
    const activeVer = getActiveSceneVersion(scene);
    if (!activeVer || !activeVer.dataUrl) return scene;

    const existingByLink = activeVer.promotedToReferenceId
      ? nextReferences.find((r) => r.id === activeVer.promotedToReferenceId && !r.archived)
      : undefined;
    const existingBySlot = nextReferences.find(
      (r) =>
        !r.archived &&
        r.category === 'approved_scenes' &&
        getTechVehicleStoryboardRefSceneNumber(r) === scene.number
    );
    const existingRef = existingByLink ?? existingBySlot;

    const isHero = scene.number === 1;
    const refName = isHero
      ? `Hero 9:16 Vehículo × Sony — Escena 01 (${activeVer.label})`
      : `Storyboard Esc. ${String(scene.number).padStart(2, '0')} — ${scene.name} (${activeVer.label})`;
    const refDesc = isHero
      ? 'Imagen Hero 9:16 aprobada del prototipo ya fusionado (vehículo + producto Sony): ancla maestra de continuidad para Escenas 02–08.'
      : `Imagen aprobada en Storyboard de la Escena ${String(scene.number).padStart(2, '0')} (${scene.name}): ancla de continuidad exacta para escenas hermanas (consola, mandos, frente o trasera).`;

    let anchorRef: VisualReference;
    if (existingRef) {
      anchorRef = {
        ...existingRef,
        name: refName,
        description: refDesc,
        dataUrl: activeVer.dataUrl,
        fileName: activeVer.fileName,
        role: isHero ? 'architecture' : 'aesthetic',
        priority: 5,
      };
      nextReferences = nextReferences.map((r) => (r.id === existingRef.id ? anchorRef : r));
    } else {
      anchorRef = {
        id: `ref_sb_tech_${scene.number}_${now}_${Math.random().toString(36).slice(2, 5)}`,
        category: 'approved_scenes',
        role: isHero ? 'architecture' : 'aesthetic',
        name: refName,
        description: refDesc,
        priority: 5,
        dataUrl: activeVer.dataUrl,
        fileName: activeVer.fileName,
        mimeType: 'image/jpeg',
        uploadedAt: now + scene.number,
      };
      nextReferences = [anchorRef, ...nextReferences];
    }

    sceneAnchorRefByNumber.set(scene.number, anchorRef);

    return {
      ...scene,
      versions: scene.versions.map((v) =>
        v.id === activeVer.id ? { ...v, promotedToReferenceId: anchorRef.id } : v
      ),
    };
  });

  if (sceneAnchorRefByNumber.size === 0) {
    return { updatedProject: project, anchoredSceneNumbers: [], linkedSceneCount: 0 };
  }

  const rawMasterIds = new Set(
    nextReferences.filter((r) => r.category === 'master').map((r) => r.id)
  );
  const allStoryboardRefIds = new Set(
    nextReferences
      .filter(
        (r) =>
          r.category === 'approved_scenes' &&
          (isTechVehicleHeroReference(r) || getTechVehicleStoryboardRefSceneNumber(r) !== null)
      )
      .map((r) => r.id)
  );

  const sonyRef = nextReferences.find(
    (r) =>
      !r.archived &&
      !allStoryboardRefIds.has(r.id) &&
      (r.category === 'tech_props' ||
        (!rawMasterIds.has(r.id) &&
          r.category !== 'approved_scenes' &&
          /sony|producto|aud[ií]fonos|walkman|cd|hardware/i.test(`${r.name} ${r.description}`)))
  );

  const heroRef = sceneAnchorRefByNumber.get(1) ?? null;

  // Dependency map: which loaded Storyboard scenes feed continuity into scene N (ordered by priority)
  const subtype = project.vehicleSubtype ?? 'motorcycle';
  const isMotorcycleRearShockScene6 = subtype === 'motorcycle' || subtype === 'random';
  const getPreferredAnchorNumbersForScene = (sceneNumber: number): number[] => {
    switch (sceneNumber) {
      case 1:
        return []; // Scene 01 stays fused from raw donor + Sony product
      case 2:
        return [1, 7]; // Front detail anchored by Hero (+ Esc 07 if already generated)
      case 3:
        return [1, 8]; // Rear detail anchored by Hero (+ Overhead rear if already generated)
      case 4:
        return isMotorcycleRearShockScene6 ? [5, 1] : [5, 1, 6]; // Interior console+steering anchored by Console + Hero
      case 5:
        return [4, 1]; // Console detail anchored by Interior (Esc 04!) + Hero
      case 6:
        return isMotorcycleRearShockScene6
          ? [1, 8, 3] // Rear wheel shock absorber macro anchored by Hero (Esc 01) + Rear views (Esc 08 / Esc 03)
          : [4, 5, 1]; // Steering/yoke detail anchored by Interior (Esc 04!) + Console (Esc 05) + Hero
      case 7:
        return [1, 2]; // Low-angle front wheel anchored by Hero + Front detail (Esc 02)
      case 8:
        return [1, 3]; // Overhead rear view anchored by Hero + Rear detail (Esc 03)
      default:
        return [1];
    }
  };

  let linkedSceneCount = 0;

  const finalScenes = updatedScenesWithPromotedVersions.map((scene) => {
    if (scene.number === 1) return scene;

    const preferredNums = getPreferredAnchorNumbersForScene(scene.number);
    const chosenAnchors: VisualReference[] = [];
    for (const num of preferredNums) {
      if (num === scene.number) continue;
      const candidate = sceneAnchorRefByNumber.get(num);
      if (candidate && !chosenAnchors.some((a) => a.id === candidate.id)) {
        chosenAnchors.push(candidate);
      }
      if (chosenAnchors.length >= 2) break; // Max 2 Storyboard anchors + Sony Product = crisp 3-ref ceiling
    }

    if (chosenAnchors.length === 0) return scene;

    linkedSceneCount += 1;

    const nextSelectedIds = [
      ...chosenAnchors.map((a) => a.id),
      ...(sonyRef ? [sonyRef.id] : []),
    ];

    const nextControls = { ...(scene.referenceControls ?? {}) };
    rawMasterIds.forEach((id) => {
      delete nextControls[id];
    });
    allStoryboardRefIds.forEach((id) => {
      if (!nextSelectedIds.includes(id)) {
        delete nextControls[id];
      }
    });

    const isScene6RearShockOrSteeringMacro =
      scene.number === 6 &&
      (subtype === 'motorcycle' || subtype === 'car' || subtype === 'random');

    chosenAnchors.forEach((anchor, idx) => {
      const srcNum = getTechVehicleStoryboardRefSceneNumber(anchor);
      const isCockpitLink =
        srcNum === 4 || srcNum === 5 || (srcNum === 6 && !isMotorcycleRearShockScene6);
      nextControls[anchor.id] = {
        role: 'visual_continuity',
        priority: idx === 0 ? 'high' : 'medium',
        instructions: isScene6RearShockOrSteeringMacro
          ? subtype === 'car'
            ? `Continuidad macro exacta del volante del automóvil desde Storyboard Esc. ${String(srcNum ?? 1).padStart(2, '0')}: enfocar en Extreme Close-Up súper cerrado el aro del volante tipo yoke, diales de pulgar y levas CNC conservando la paleta del producto (consola central suavemente desenfocada o fuera de foco).`
            : `Continuidad macro exacta del amortiguador trasero de la moto desde Storyboard Esc. ${String(srcNum ?? 1).padStart(2, '0')}: enfocar en Extreme Close-Up súper cerrado el amortiguador trasero (monoshock), resorte helicoidal anodizado, anillos CNC de precarga, vástago hidráulico y anclaje al basculante conservando exactamente el diseño y acabados de esta moto (rueda trasera, escape y hangar suavemente desenfocados en bokeh).`
          : isCockpitLink
            ? `Continuidad exacta desde Storyboard Esc. ${String(srcNum).padStart(2, '0')}: conservar 100% idéntica esta consola Sony (diales, sliders, pantalla micro-OLED, bisel, logo SONY) y los mandos/manubrio/volante desde el nuevo ángulo.`
            : 'Prototipo aprobado del Storyboard (HERO): conservar 100% idénticas las llantas delanteras y traseras (sin agregar cubiertas o parlantes donde la llanta es abierta), basculante, suspensión, colín, carenados, colores y hangar blanco R&D desde el nuevo ángulo.',
      };
    });

    return {
      ...scene,
      selectedReferenceIds: nextSelectedIds,
      referenceControls: nextControls,
      continuity: {
        ...scene.continuity,
        comparedReferenceId: chosenAnchors[0].id,
      },
    };
  });

  return {
    updatedProject: {
      ...project,
      coverImageUrl: heroRef?.dataUrl || project.coverImageUrl,
      references: nextReferences,
      scenes: finalScenes,
      updatedAt: now,
    },
    anchoredSceneNumbers: Array.from(sceneAnchorRefByNumber.keys()).sort((a, b) => a - b),
    linkedSceneCount,
  };
}

/**
 * Applies the exact 8-scene Motorcycle or Car blueprint (all cameras moving LEFT)
 * to an existing `tech_vehicle` project while preserving already uploaded Storyboard images/versions
 * and re-syncing continuity automatically.
 */
export function applyTechVehicleMasterTemplateToProject(
  project: Project,
  vehicleSubtype: TechVehicleSubtype,
  now: number = Date.now()
): Project {
  const slots = getTechVehicleTemplate(vehicleSubtype, project.name);
  const existingByNumber = new Map<number, Scene>();
  project.scenes.forEach((s) => existingByNumber.set(s.number, s));

  const activeRefs = project.references.filter((r) => !r.archived);
  const defaultVehicleRef =
    activeRefs.find((r) => r.category === 'master') ??
    activeRefs.find((r) => isTechVehicleHeroReference(r)) ??
    activeRefs[0];
  const defaultSonyRef = activeRefs.find(
    (r) =>
      r.id !== defaultVehicleRef?.id &&
      (r.category === 'tech_props' ||
        /sony|producto|aud[ií]fonos|walkman|cd|hardware/i.test(`${r.name} ${r.description}`))
  );
  const fallbackRefIds = [
    ...(defaultVehicleRef ? [defaultVehicleRef.id] : []),
    ...(defaultSonyRef ? [defaultSonyRef.id] : []),
  ];

  const rebuiltScenes: Scene[] = slots.map((slot) => {
    const existing = existingByNumber.get(slot.number);
    const focalLength =
      slot.recommendedShotSize === 'extreme_close_up'
        ? '100mm Macro'
        : slot.recommendedShotSize === 'close_up'
          ? '85mm Retrato / Detalle'
          : '35mm Narrativo estándar';
    const depthOfField =
      slot.recommendedShotSize === 'extreme_close_up' || slot.recommendedShotSize === 'close_up'
        ? 'Reducida cinematográfica (f/2.0)'
        : 'Profunda (f/8.0 — foco extendido)';

    const baseAnim: Scene['animation'] = existing?.animation ?? {
      cameraMovement: slot.recommendedCameraMovement,
      cameraNotes: slot.cameraNotesEn,
      subjectMovement: '',
      environmentalMovement: '',
      intensity: slot.recommendedIntensity,
      durationSeconds: slot.recommendedDurationSeconds,
      motionRestrictions: '',
      preventMorphing: true,
      preventFlickering: true,
      preventSpontaneousObjects: true,
      preventUnintendedCamera: true,
      promptStyle: 'concise',
      generatedPrompt: '',
      isPromptManuallyEdited: false,
    };

    const baseContinuity: Scene['continuity'] = existing?.continuity ?? {
      criteria: {
        character: 'pending',
        architecture: 'pending',
        color: 'pending',
        lighting: 'pending',
        material: 'pending',
        atmosphere: 'pending',
        photographic: 'pending',
      },
      notes: '',
      comparedReferenceId: null,
      evaluatedAt: null,
    };

    return {
      id: existing?.id ?? `scn_tv_${slot.number}_${now}_${Math.random().toString(36).slice(2, 5)}`,
      number: slot.number,
      name: slot.titleEs,
      customDirectionBrief: slot.directorBriefEs,
      narrativeDescription: slot.directorSpecEn,
      charactersInvolved: '',
      locationAndEnvironment:
        'Clean bright white industrial R&D workshop hangar completely empty of any other vehicles, with painted white steel columns, paneled white walls, overhead linear LED bay light strips, white steel service door with glowing green emergency exit sign, smooth semi-gloss light-gray sealed epoxy floor with soft reflections and a faint faded yellow floor safety stripe, black floor power cables, and completely open uncluttered white hangar bay walls around the sole hero prototype.',
      subjectAction: '',
      shotSize: slot.recommendedShotSize,
      cameraAngle: slot.recommendedCameraAngle,
      focalLength,
      depthOfField,
      composition: slot.compositionEn,
      lighting: slot.lightingEn,
      selectedReferenceIds:
        existing && existing.selectedReferenceIds.length > 0
          ? existing.selectedReferenceIds
          : fallbackRefIds,
      referenceControls: existing?.referenceControls,
      subjectClassification: existing?.subjectClassification,
      morphologicalContinuity: existing?.morphologicalContinuity,
      referenceIntelligence: existing?.referenceIntelligence,
      framingControl: existing?.framingControl,
      adaptivePrompt: existing?.adaptivePrompt ?? {
        modelProfile: 'google_flow_nano_banana',
        promptMode: 'reference_first',
        selectiveVisualDna: true,
        compositionFirst: true,
        referenceIsolation: true,
        redundancyRemoval: true,
        conflictResolution: true,
      },
      negativeInstructions:
        vehicleSubtype === 'car'
          ? 'No other vehicles, trucks, vans, or parked machines in the background, no generic modern showroom supercar, no stock factory street bodywork, no exterior side mirrors or protruding door handles, no dark gloomy abandoned concrete cave, no CGI look, no 3D render gloss, no plastic toy finish, no floating white studio cutout, no overlaid text, no watermarks'
          : vehicleSubtype === 'flying_craft'
            ? 'No other vehicles, trucks, vans, or parked machines in the background, no conventional car wheels or street tires, no generic cartoon sci-fi toy spaceship, no dark gloomy abandoned concrete cave, no CGI look, no 3D render gloss, no plastic toy finish, no floating white studio cutout, no overlaid text, no watermarks'
            : vehicleSubtype === 'rover' || vehicleSubtype === 'hyper_pod'
              ? 'No other vehicles, trucks, vans, or parked machines in the background, no generic stock production showroom vehicle, no dark gloomy abandoned concrete cave, no CGI look, no 3D render gloss, no plastic toy finish, no floating white studio cutout, no overlaid text, no watermarks'
              : 'No other vehicles, trucks, vans, or parked machines in the background, no stock factory street motorcycle or showroom superbike, no exposed engine block or open tubular frame gaps, no open gap under the seat, no exposed conventional exhaust pipe, no transparent windshield, no side mirrors, no MotoGP winglets, no dark gloomy abandoned concrete cave, no CGI look, no 3D render gloss, no plastic toy finish, no floating white studio cutout, no overlaid text, no watermarks',
      aspectRatio: '9:16',
      resolution: existing?.resolution ?? '2K',
      targetModelId: existing?.targetModelId ?? 'nano-banana-pro',
      seed: existing?.seed ?? '',
      status: existing?.status ?? 'draft',
      durationSeconds: slot.recommendedDurationSeconds,
      generatedPrompt: '',
      isPromptManuallyEdited: false,
      versions: existing?.versions ?? [],
      activeVersionId: existing?.activeVersionId ?? null,
      animation: {
        ...baseAnim,
        cameraMovement: slot.recommendedCameraMovement,
        intensity: slot.recommendedIntensity,
        durationSeconds: slot.recommendedDurationSeconds,
        cameraNotes: slot.cameraNotesEn,
        subjectMovement: getTechVehicleStaticSubjectAnchor(vehicleSubtype),
        environmentalMovement: '',
        motionRestrictions: 'Keep the vehicle completely still; only the camera moves.',
        promptStyle: 'concise',
        generatedPrompt: '',
        isPromptManuallyEdited: false,
      },
      continuity: baseContinuity,
    };
  });

  const upgradedVisualDna: Project['visualDna'] = applySonyProductNameToTechVehicleVisualDna(
    {
      ...project.visualDna,
      architecturalLanguage:
        'Clean bright white industrial R&D workshop hangar completely empty of any other vehicles, featuring painted white steel columns, paneled white walls, overhead conduits and linear LED bay light strips, white steel service door with glowing green emergency exit sign, and completely open uncluttered white hangar bay walls in the background',
      environmentalDesign:
        'Smooth semi-gloss light-gray sealed industrial epoxy hangar floor with crisp dark contact shadows, soft mirror-like reflections of the prototype and ceiling light strips, subtle real workshop scuffs, faint faded yellow floor safety line, and grounded floor power cables',
      colorGrading:
        'Crisp cool-neutral editorial R&D automotive photography grade (~5600K) with deep tactile matte blacks, bright clean white workshop walls, reflective light-gray epoxy floor, and accurate brushed-metal speculars',
      lightingDirectionIntensity:
        'Bright cool-neutral overhead linear industrial LED / fluorescent workshop bay light strips acting as crisp clinical softboxes, casting clean elongated specular highlights along the matte-obsidian monocoque, brushed metal bevels, and glossy light-gray epoxy floor',
      atmosphericDensity:
        'Crystal-clear real interior R&D workshop air with zero artificial haze, smoke, or floating dust gimmicks',
      visualRestrictions:
        'No other vehicles, trucks, vans, or parked machines in the background, no stock factory showroom bodywork, no exposed mechanical clutter, no shallow SONY decal slapped onto a normal factory vehicle, no dark gloomy abandoned concrete cave, no CGI look, no 3D render gloss, no plastic toy finish, no neon cyberpunk clutter, no floating cutout background, no overlaid text, no watermarks',
    },
    project.name
  );

  const canonicalProductName = resolveTechVehicleSonyProductName(project.name);
  const syncedFusionProfile = project.techVehicleFusionProfile
    ? {
        ...project.techVehicleFusionProfile,
        productNameEs: canonicalProductName,
      }
    : project.techVehicleFusionProfile;

  const rebuiltProject: Project = {
    ...project,
    productionType: 'tech_vehicle',
    vehicleSubtype,
    techVehicleFusionProfile: syncedFusionProfile,
    visualDna: upgradedVisualDna,
    scenes: rebuiltScenes,
    updatedAt: now,
  };

  return syncTechVehicleStoryboardContinuity(rebuiltProject, now).updatedProject;
}

/**
 * Cleanly resets a `tech_vehicle` project from scratch:
 * - Removes ALL visual references (`references: []`) and project cover image
 * - Clears ALL uploaded Storyboard versions & reference links across Scenes 01..08
 * - Applies the fresh 8-scene empty white R&D hangar template for the active Moto/Auto subtype
 * so the user can start cleanly from Image #1 (Escena 01).
 */
export function resetTechVehicleProjectFromScratch(
  project: Project,
  vehicleSubtype: TechVehicleSubtype = project.vehicleSubtype ?? 'motorcycle',
  now: number = Date.now()
): Project {
  const wipedProject: Project = {
    ...project,
    coverImageUrl: '',
    references: [],
    scenes: [],
    updatedAt: now,
  };
  return applyTechVehicleMasterTemplateToProject(wipedProject, vehicleSubtype, now);
}

/**
 * Safely upgrades existing saved motorcycle `tech_vehicle` projects whose Scene 06
 * still uses the legacy front brake lever/master cylinder template into the new
 * rear wheel coilover shock absorber (monoshock) macro template, while preserving
 * all other scenes, images, and references untouched.
 */
export function migrateMotoScene6BrakeToRearShock(
  project: Project,
  now: number = Date.now()
): { project: Project; changed: boolean } {
  if (project.productionType !== 'tech_vehicle') {
    return { project, changed: false };
  }
  const subtype = project.vehicleSubtype ?? 'motorcycle';
  if (subtype !== 'motorcycle' && subtype !== 'random') {
    return { project, changed: false };
  }
  const scene6 = project.scenes.find((s) => s.number === 6);
  if (!scene6) return { project, changed: false };

  const legacyMeta = `${scene6.name} ${scene6.customDirectionBrief ?? ''} ${scene6.narrativeDescription}`;
  const isLegacyBrakeScene6 =
    /\b(freno de la moto|bomba y palanca|hydraulic front brake|brake master cylinder|Extreme Close-Up freno)\b/i.test(
      legacyMeta
    ) && !/\b(amortiguador|monoshock|coilover|rear\s+wheel\s+coilover)\b/i.test(legacyMeta);

  if (!isLegacyBrakeScene6) {
    return { project, changed: false };
  }

  const slot6 = getTechVehicleTemplate(subtype, project.name).find((s) => s.number === 6);
  if (!slot6) return { project, changed: false };

  const updatedProject: Project = {
    ...project,
    scenes: project.scenes.map((s) => {
      if (s.number !== 6) return s;
      return {
        ...s,
        name: slot6.titleEs,
        customDirectionBrief: slot6.directorBriefEs,
        narrativeDescription: slot6.directorSpecEn,
        shotSize: slot6.recommendedShotSize,
        cameraAngle: slot6.recommendedCameraAngle,
        focalLength: '100mm Macro',
        depthOfField: 'Reducida cinematográfica (f/2.0)',
        composition: slot6.compositionEn,
        lighting: slot6.lightingEn,
        generatedPrompt: s.isPromptManuallyEdited ? s.generatedPrompt : '',
        animation: {
          ...s.animation,
          cameraMovement: slot6.recommendedCameraMovement,
          cameraNotes: slot6.cameraNotesEn,
          intensity: slot6.recommendedIntensity,
          durationSeconds: slot6.recommendedDurationSeconds,
          generatedPrompt: s.animation.isPromptManuallyEdited
            ? s.animation.generatedPrompt
            : '',
        },
      };
    }),
    updatedAt: now,
  };

  return {
    project: syncTechVehicleStoryboardContinuity(updatedProject, now).updatedProject,
    changed: true,
  };
}
