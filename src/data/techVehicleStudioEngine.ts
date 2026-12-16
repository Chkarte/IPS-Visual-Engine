import type {
  Project,
  Scene,
  TechVehicleConceptSpec,
  TechVehicleCreationMode,
  TechVehicleFusionProfile,
  TechVehicleSubtype,
  TechVehicleVariationDirective,
  TechVehicleVariationMode,
  VisualReference,
} from '../types/project';
import {
  applySonyProductNameToTechVehicleVisualDna,
  applyTechVehicleMasterTemplateToProject,
  getTechVehicleStoryboardRefSceneNumber,
  isTechVehicleHeroReference,
  resolveTechVehicleSonyProductName,
  syncTechVehicleStoryboardContinuity,
  TECH_VEHICLE_CAR_TEMPLATE,
  TECH_VEHICLE_MOTORCYCLE_TEMPLATE,
  type TechVehicleTemplateSlot,
} from './techVehicleTemplate';
import {
  TECH_VEHICLE_FLYING_CRAFT_TEMPLATE,
  TECH_VEHICLE_HYPER_POD_TEMPLATE,
  TECH_VEHICLE_ROVER_TEMPLATE,
} from './techVehicleArchetypeTemplates';

export {
  TECH_VEHICLE_FLYING_CRAFT_TEMPLATE,
  TECH_VEHICLE_HYPER_POD_TEMPLATE,
  TECH_VEHICLE_ROVER_TEMPLATE,
};

export type ConcreteTechVehicleSubtype = Exclude<TechVehicleSubtype, 'random'>;

export interface TechVehicleSubtypeOption {
  id: TechVehicleSubtype;
  labelEs: string;
  shortLabelEs: string;
  hintEs: string;
}

export const TECH_VEHICLE_SUBTYPE_OPTIONS: readonly TechVehicleSubtypeOption[] = [
  {
    id: 'motorcycle',
    labelEs: 'Moto Prototipo',
    shortLabelEs: 'Moto',
    hintEs: 'Carenado blindado + mecánica y cables expuestos',
  },
  {
    id: 'car',
    labelEs: 'Auto Interceptor',
    shortLabelEs: 'Auto',
    hintEs: 'Cuña retro-futurista, paneles remachados y difusor',
  },
  {
    id: 'rover',
    labelEs: 'Rover Táctico',
    shortLabelEs: 'Rover',
    hintEs: 'Todoterreno blindado con suspensión y llantas sin aire',
  },
  {
    id: 'hyper_pod',
    labelEs: 'Hyper-Pod',
    shortLabelEs: 'Hyper-Pod',
    hintEs: 'Monocasco futurista con ruedas sin eje / turbina',
  },
  {
    id: 'flying_craft',
    labelEs: 'Vehículo Volador',
    shortLabelEs: 'Volador',
    hintEs: 'Nave VTOL / Hover industrial con turbinas y cableado',
  },
  {
    id: 'random',
    labelEs: 'Aleatorio (Inventar)',
    shortLabelEs: 'Aleatorio',
    hintEs: 'Mezcla y crea un vehículo futurista distinto cada vez',
  },
];

/**
 * Resolves the 8-scene template for ANY TechVehicleSubtype (including rover, hyper_pod, flying_craft).
 */
export function getExtendedTechVehicleTemplate(
  vehicleSubtype: TechVehicleSubtype = 'motorcycle',
  conceptSpec?: TechVehicleConceptSpec | null
): readonly TechVehicleTemplateSlot[] {
  const effective: ConcreteTechVehicleSubtype =
    vehicleSubtype === 'random'
      ? conceptSpec?.resolvedSubtype ?? 'motorcycle'
      : vehicleSubtype;

  switch (effective) {
    case 'car':
      return TECH_VEHICLE_CAR_TEMPLATE;
    case 'rover':
      return TECH_VEHICLE_ROVER_TEMPLATE;
    case 'hyper_pod':
      return TECH_VEHICLE_HYPER_POD_TEMPLATE;
    case 'flying_craft':
      return TECH_VEHICLE_FLYING_CRAFT_TEMPLATE;
    case 'motorcycle':
    default:
      return TECH_VEHICLE_MOTORCYCLE_TEMPLATE;
  }
}

interface RandomChassisBlueprints {
  titleEs: string;
  codenamePrefix: string;
  chassisArchitectureEn: string;
  exposedMechanicsEn: string;
  propulsionOrWheelsEn: string;
  cockpitControlsEn: string;
}

const CHASSIS_POOL: Record<ConcreteTechVehicleSubtype, readonly RandomChassisBlueprints[]> = {
  motorcycle: [
    {
      titleEs: 'Moto Prototipo Monocasco Bala + Chasis Expuesto',
      codenamePrefix: 'AK-M',
      chassisArchitectureEn:
        'radical low-slung bullet-nose experimental prototype motorcycle with heavy angled forward composite armor fairing tapering back into a floating solo saddle and raw skeletal rear swingarm',
      exposedMechanicsEn:
        'exposed central electric-turbine drive barrel, bundled braided black hydraulic hoses, visible red coilover mono-shock, CNC billet rear subframe, finned aluminum heatsink ribs, and floor diagnostic umbilical cable',
      propulsionOrWheelsEn:
        'chunky industrial knobby/semi-slick tires wrapped around solid matte composite turbofan aero wheel covers with exposed slotted brake discs and radial Brembo-style calipers',
      cockpitControlsEn:
        'recessed tactile upper-spine control console with machined knurled rotary knobs, grooved sliders, crimson-rimmed micro-OLED telemetry display, and low CNC clip-on handlebars',
    },
    {
      titleEs: 'Moto Dragster Experimental de Salar (Tubo + Blindaje)',
      codenamePrefix: 'SL-X',
      chassisArchitectureEn:
        'ultra-long wheelbase experimental land-speed salt-flat prototype motorcycle with horizontal tubular armored upper shell, blunt rectangular LED nose cowl, and slammed low-gravity stance',
      exposedMechanicsEn:
        'fully exposed massive dark-anodized boxer/hybrid drive core underneath the bolted upper shell, external coilover rear damper, braided steel coolant lines, warning plates, and bolted access hatches',
      propulsionOrWheelsEn:
        'oversized wide slick rear tire on solid carbon-composite aero disc wheel and hub-center steered front wheel with exposed billet caliper bracket',
      cockpitControlsEn:
        'flush forward-mounted industrial telemetry module with tactile metal toggle switches, rotary selector dials, micro-OLED strip, and narrow machined billet drag bars',
    },
    {
      titleEs: 'Moto Retro-Wedge Cassette-Futurism 1988',
      codenamePrefix: 'CF-250',
      chassisArchitectureEn:
        'angular Japanese 1980s-to-future cassette-futurism wedge prototype motorcycle with sharp faceted composite front fairing, integrated angular side pannier pods, and stepped leather solo seat',
      exposedMechanicsEn:
        'recessed side mechanical bay exposing ribbed aluminum cooling fins, braided wiring harnesses, anodized hydraulic lines, and bolted inspection fasteners along the lower chassis keel',
      propulsionOrWheelsEn:
        'enclosed faceted front wheel armor shrouds over thick street-spec tires with machined brake ventilation ducts',
      cockpitControlsEn:
        'retro-futuristic analog-digital Sony-inspired instrument deck with physical sliders, tactile pushbuttons, glowing amber/crimson micro-OLED bar graph, and ergonomic clip-on controls',
    },
  ],
  car: [
    {
      titleEs: 'Auto Interceptor Cuña Extendida R&D',
      codenamePrefix: 'INT-84',
      chassisArchitectureEn:
        'radical retro-futuristic wedge-nose experimental interceptor car with dramatically elongated riveted composite front aero nose, chopped greenhouse cabin, and stripped mechanical rear bay',
      exposedMechanicsEn:
        'exposed rear tubular crash frame, visible rear twin-exhaust turbine canisters, external coilover struts, braided steel fuel and hydraulic lines, and louvered front aero radiator vents',
      propulsionOrWheelsEn:
        'massive solid matte-black turbofan aero covers on the wide rear wheels paired with tucked deep-dish industrial front rally wheels',
      cockpitControlsEn:
        'recessed tactile center console with knurled aluminum rotary dials, grooved sliders, crimson-bezel micro-OLED display, and compact futuristic yoke steering wheel',
    },
    {
      titleEs: 'Auto Cyber-Rally Chasis Recortado',
      codenamePrefix: 'CRX-R',
      chassisArchitectureEn:
        'experimental stripped-rear cyber-rally prototype coupe with extended composite front ground-effect splitter, riveted widebody fenders, and cut-away rear axle exposing raw mechanical engineering',
      exposedMechanicsEn:
        'fully exposed rear suspension arms, remote-reservoir shock absorbers, braided wiring looms, raw titanium muffler canister, riveted exterior hood latches, and aerodynamic rear wing stays',
      propulsionOrWheelsEn:
        'rugged all-terrain rally tires on machined five-spoke magnesium industrial wheels with visible ventilated brake rotors',
      cockpitControlsEn:
        'stripped carbon-and-aluminum motorsport cockpit featuring a recessed Sony-grade tactile telemetry console, guarded switches, micro-OLED cluster, and Alcantara yoke steering',
    },
    {
      titleEs: 'Auto Monocasco Stealth-Wedge Experimental',
      codenamePrefix: 'VX-900',
      chassisArchitectureEn:
        'ultra-low monolithic aerodynamic wedge concept car with flush darkened glass canopy, razor-precise bolted matte composite body panels, zero exterior mirrors, and deep side air-intake tunnels',
      exposedMechanicsEn:
        'recessed rear engine-deck viewing slats revealing glowing copper-anodized busbars, braided high-voltage power conduits, CNC pushrod suspension linkages, and machined titanium fasteners',
      propulsionOrWheelsEn:
        'oversized flat solid matte-polymer aerodynamic wheel covers with recessed radial acoustic cooling vents',
      cockpitControlsEn:
        'integrated sculpted center spine with knurled metallic dials, tactile ribbed sliders, micro-OLED telemetry display, and futuristic billet yoke steering wheel',
    },
  ],
  rover: [
    {
      titleEs: 'Rover Táctico Blindado de Exploración',
      codenamePrefix: 'RV-012',
      chassisArchitectureEn:
        'heavy armored futuristic 4x4 tactical exploration buggy with faceted ballistic composite hull panels, armored visor slit windows, and roof-mounted optical reconnaissance sensor pod',
      exposedMechanicsEn:
        'massive exposed CNC machined double-wishbone suspension arms, heavy braided hydraulic brake and steering hoses, dual bypass coilover shocks, side auxiliary power canisters, and bolted access panels',
      propulsionOrWheelsEn:
        'four giant rugged airless honeycomb non-pneumatic radial tires mounted on deep armored planetary wheel hubs',
      cockpitControlsEn:
        'rugged industrial tactical console with guarded metal toggle switches, knurled rotary dials, glowing micro-OLED terrain telemetry screen, and twin-grip yoke steering',
    },
    {
      titleEs: 'Buggy Lunar / Desértico Articulado Hi-Tech',
      codenamePrefix: 'EX-6X',
      chassisArchitectureEn:
        'low-profile wide-track futuristic desert/lunar industrial rover with modular bolted ceramic-composite armor pods, exposed exo-frame roll cage, and forward articulated sensor boom',
      exposedMechanicsEn:
        'bundled orange-and-black high-voltage braided power cables snaking into exposed hub-motor housings, CNC steering tie rods, finned radiator cores, and bolted titanium fasteners',
      propulsionOrWheelsEn:
        'oversized chevron-tread airless composite-spoke wheels with exposed hydraulic caliper assemblies',
      cockpitControlsEn:
        'recessed tactile control deck with ribbed sliders, machined encoders, micro-OLED status strip, and ergonomic combat-grade yoke controller',
    },
  ],
  hyper_pod: [
    {
      titleEs: 'Hyper-Pod Orbital con Ruedas Sin Eje',
      codenamePrefix: 'DVB-500',
      chassisArchitectureEn:
        'sleek futuristic low-slung monocoque hyper-pod with sculpted organic-industrial composite fuselage, panoramic flush darkened glass bubble canopy, and four cantilevered outboard wheel pods',
      exposedMechanicsEn:
        'exposed internal magnetic stator rings inside the hollow hubless wheels, copper-wound drive coils, braided high-voltage conduits tucked inside the articulated side arms, and machined titanium hinge pins',
      propulsionOrWheelsEn:
        'four colossal hollow hubless orbital wheels wrapped in wide grooved tires with vertical flush LED marker blades on the wheel fairings',
      cockpitControlsEn:
        'floating sculpted center console with precision knurled rotary dials, grooved tactile sliders, dark micro-OLED waveform display, and futuristic dual-grip yoke',
    },
    {
      titleEs: 'Cápsula Terrestre Monocasco de Alta Velocidad',
      codenamePrefix: 'HP-88',
      chassisArchitectureEn:
        'razor-sleek twin-hull futuristic land-pod prototype with central recessed aerodynamic tunnel, armored ceramic-matte side pods, and flush wrap-around obsidian glass cockpit',
      exposedMechanicsEn:
        'visible central active-aero hydraulic struts, braided telemetry cabling routing along the spine channel, finned thermal exchanger blades, and recessed CNC quick-release fasteners',
      propulsionOrWheelsEn:
        'deep shrouded turbine-blade wheels with solid matte aerodynamic outer discs and internal cooling vanes',
      cockpitControlsEn:
        'minimalist high-density tactile instrument bridge with aluminum rotary knobs, backlit physical switches, micro-OLED readout, and billet steering yoke',
    },
  ],
  flying_craft: [
    {
      titleEs: 'Nave VTOL Industrial con Turbinas Vectoriales',
      codenamePrefix: 'VT-404',
      chassisArchitectureEn:
        'compact single-pilot experimental industrial VTOL flying vehicle resting on articulated titanium landing skids, featuring angular bolted composite nose armor, darkened armored canopy, and four tilted ducted turbofan nacelles',
      exposedMechanicsEn:
        'heavily detailed exposed CNC gimbal actuators, braided steel hydraulic lines, bundled black-and-copper avionics wiring harnesses routing between the hull and thrusters, heat-tinted exhaust louvers, and floor power umbilical cables',
      propulsionOrWheelsEn:
        'four heavy-duty ducted vectored turbofan lift pods with visible multi-blade carbon rotors and articulated titanium shock-absorbing landing skids',
      cockpitControlsEn:
        'dense fighter-grade tactile avionics console with knurled rotary encoders, crimson flip-guarded toggle switches, grooved thrust sliders, glowing micro-OLED vector HUD, and ergonomic flight stick',
    },
    {
      titleEs: 'Hover-Bike / Speeder Antigravedad de Taller R&D',
      codenamePrefix: 'HV-77',
      chassisArchitectureEn:
        'radical straddle-cockpit futuristic hover-craft / speeder prototype resting on low retractable workshop stands, combining a heavy sloped bullet-nose composite cowling with twin oversized rear vectoring turbine barrels',
      exposedMechanicsEn:
        'exposed central fusion-capacitor bay packed with finned aluminum heatsinks, braided high-voltage cabling, hydraulic pitch-vane linkages, CNC machined intake guide vanes, and stenciled danger placards',
      propulsionOrWheelsEn:
        'forward downward-vectored intake ducts and massive twin rear articulated titanium thrust-vectoring nozzles (zero road wheels)',
      cockpitControlsEn:
        'recessed dorsal flight console with physical tactile dials, sliders, glowing micro-OLED altitude/attitude display, and twin articulated flight-grip handlebars',
    },
    {
      titleEs: 'Aeronave de Carga Táctica Coaxial',
      codenamePrefix: 'AX-19',
      chassisArchitectureEn:
        'brutalist industrial futuristic short-range flying shuttle resting on heavy oleo-strut landing skids, featuring riveted flat composite armor plates, chin-mounted optical LIDAR turret, and twin shrouded side lift thrusters',
      exposedMechanicsEn:
        'exposed external fuel/power manifolds, braided avionics cable bundles clamped along the lower bulkhead, visible hydraulic skid dampers, pitot sensors, and service inspection doors',
      propulsionOrWheelsEn:
        'twin massive armored side tilt-rotor ducted fans with exposed pitch actuators and four-point titanium landing skids',
      cockpitControlsEn:
        'overhead and center tactile flight console with machined encoders, guarded switches, micro-OLED telemetry displays, and dual-axis CNC flight stick + throttle quadrant',
    },
  ],
};

interface LiveryPreset {
  nameEs: string;
  armorPanelsAndLiveryEn: string;
  paletteColors: { name: string; hex: string }[];
}

const LIVERY_POOL: readonly LiveryPreset[] = [
  {
    nameEs: 'Coral Prototipo Desgastado + Negro Mecánico',
    armorPanelsAndLiveryEn:
      'weathered matte coral-terracotta painted composite armor panels with realistic chipped edge patina, crisp white stenciled prototype serial numbers, small Japanese/English technical warning stencils, and raw matte-black anodized mechanical core',
    paletteColors: [
      { name: 'Coral prototipo', hex: '#C86D5B' },
      { name: 'Grafito mecánico', hex: '#1B1E23' },
      { name: 'Blanco taller R&D', hex: '#E6EAEF' },
      { name: 'Epoxi gris hangar', hex: '#A8B0BA' },
      { name: 'Titanio cepillado', hex: '#8A939E' },
    ],
  },
  {
    nameEs: 'Blanco Cerámico + Franjas Rojas R&D',
    armorPanelsAndLiveryEn:
      'bolted matte off-white and pale sage-gray industrial composite fairing panels accented with diagonal weathered crimson racing stripes, stenciled prototype number decals, recessed hex bolts, and dark oil-stained raw mechanical subframes',
    paletteColors: [
      { name: 'Cerámica blanca R&D', hex: '#D8DCD6' },
      { name: 'Rojo técnico', hex: '#B93E36' },
      { name: 'Acero oscuro', hex: '#1E2126' },
      { name: 'Epoxi gris hangar', hex: '#A8B0BA' },
      { name: 'Cobre conectores', hex: '#C68B59' },
    ],
  },
  {
    nameEs: 'Obsidiana Mate Sony + Cobre Acústico',
    armorPanelsAndLiveryEn:
      'sculpted matte-obsidian Sony-inspired polymer and forged carbon armor shells with razor-precise panel seams, recessed copper-metallic acoustic micro-vents, machined gunmetal aluminum fittings, subtle crimson telemetry trim, and crisp embossed metallic hardware markings',
    paletteColors: [
      { name: 'Obsidiana mate', hex: '#181A1E' },
      { name: 'Cobre acústico', hex: '#C68B59' },
      { name: 'Blanco taller R&D', hex: '#E6EAEF' },
      { name: 'Epoxi gris hangar', hex: '#A8B0BA' },
      { name: 'Rojo telemetría', hex: '#C63B32' },
    ],
  },
  {
    nameEs: 'Oliva Táctico + Titanio Crudo',
    armorPanelsAndLiveryEn:
      'faceted matte olive-drab and warm-gray ballistic composite armor plates with white stenciled unit serial numbers, dark gunmetal structural brackets, anodized titanium hardware, and raw braided steel hydraulic lines',
    paletteColors: [
      { name: 'Oliva táctico', hex: '#5A6050' },
      { name: 'Titanio crudo', hex: '#8E969E' },
      { name: 'Negro chasis', hex: '#1B1E22' },
      { name: 'Blanco taller R&D', hex: '#E6EAEF' },
      { name: 'Ámbar sensores', hex: '#D98A3C' },
    ],
  },
  {
    nameEs: 'Amarillo Cassette-Futurism + Polímero Negro',
    armorPanelsAndLiveryEn:
      'bold retro-futuristic industrial signal-yellow molded composite armor panels contrasted with deep matte-black ribbed polymer ducts, terracotta saddle/trim accents, and sharp stenciled technical model markings',
    paletteColors: [
      { name: 'Amarillo industrial', hex: '#E5B82E' },
      { name: 'Polímero negro', hex: '#191B1F' },
      { name: 'Terracota asiento', hex: '#9E4836' },
      { name: 'Blanco taller R&D', hex: '#E6EAEF' },
      { name: 'Epoxi gris hangar', hex: '#A8B0BA' },
    ],
  },
  {
    nameEs: 'Plata Glacial + Cobre Orbital',
    armorPanelsAndLiveryEn:
      'satin glacier-silver and pale ceramic-blue composite outer shells with crisp recessed panel lines, warm bronze/copper internal turbine rings, glowing amber-white LED marker slits, and dark matte carbon structural ribs',
    paletteColors: [
      { name: 'Plata glacial', hex: '#C6CFD6' },
      { name: 'Cobre orbital', hex: '#B98758' },
      { name: 'Carbono mate', hex: '#1C2026' },
      { name: 'Blanco taller R&D', hex: '#E6EAEF' },
      { name: 'Epoxi gris hangar', hex: '#A8B0BA' },
    ],
  },
];

const CONCRETE_SUBTYPES: readonly ConcreteTechVehicleSubtype[] = [
  'motorcycle',
  'car',
  'rover',
  'hyper_pod',
  'flying_craft',
];

let conceptRollCounter = 0;

/**
 * Invents a brand-new, internally consistent futuristic prototype vehicle blueprint
 * (bolted armored panels + exposed cables/hydraulics/CNC mechanics inside empty bright white R&D hangar).
 * Guaranteed to produce distinct vehicles on repeated calls!
 */
export function rollRandomTechVehicleConcept(
  requestedSubtype: TechVehicleSubtype = 'random',
  previousConceptId?: string | null,
  now: number = Date.now()
): TechVehicleConceptSpec {
  conceptRollCounter += 1;
  const seed = Math.abs((now % 100000) + conceptRollCounter * 7919 + Math.floor(Math.random() * 10000));

  let resolvedSubtype: ConcreteTechVehicleSubtype;
  if (requestedSubtype === 'random') {
    const prevType = previousConceptId?.split('__')[0] as ConcreteTechVehicleSubtype | undefined;
    const candidates = prevType
      ? CONCRETE_SUBTYPES.filter((t) => t !== prevType)
      : CONCRETE_SUBTYPES;
    resolvedSubtype = candidates[seed % candidates.length];
  } else {
    resolvedSubtype = requestedSubtype;
  }

  const chassisList = CHASSIS_POOL[resolvedSubtype];
  let chassisIdx = seed % chassisList.length;
  let liveryIdx = Math.floor(seed / 7) % LIVERY_POOL.length;

  // Guarantee we never roll the exact same chassis + livery combo twice in a row
  const prevComboKey = previousConceptId?.split('__').slice(0, 3).join('__');
  if (prevComboKey === `${resolvedSubtype}__${chassisIdx}__${liveryIdx}`) {
    chassisIdx = (chassisIdx + 1) % chassisList.length;
    liveryIdx = (liveryIdx + 1) % LIVERY_POOL.length;
  }

  const chassis = chassisList[chassisIdx];
  const livery = LIVERY_POOL[liveryIdx];
  const serialNum = String(10 + ((seed + conceptRollCounter * 17) % 89));
  const codename = `${chassis.codenamePrefix}${serialNum}`;
  const id = `${resolvedSubtype}__${chassisIdx}__${liveryIdx}__${serialNum}_${now}`;

  return {
    id,
    resolvedSubtype,
    codename,
    titleEs: `${chassis.titleEs} · ${codename}`,
    summaryEs: `${livery.nameEs} — paneles blindados con cables, hidráulica y mecánica CNC expuesta.`,
    chassisArchitectureEn: chassis.chassisArchitectureEn,
    exposedMechanicsEn: chassis.exposedMechanicsEn,
    armorPanelsAndLiveryEn: `${livery.armorPanelsAndLiveryEn}, marked with crisp stenciled prototype code "${codename}"`,
    propulsionOrWheelsEn: chassis.propulsionOrWheelsEn,
    cockpitControlsEn: chassis.cockpitControlsEn,
    paletteColors: livery.paletteColors,
    createdAt: now,
  };
}

export const TECH_VEHICLE_VARIATION_POOL: readonly Omit<
  TechVehicleVariationDirective,
  'id'
>[] = [
  {
    index: 0,
    labelEs: 'Exoesqueleto Abierto + Paneles Flotantes',
    summaryEs: 'Reinterpreta el vehículo con paneles flotantes divididos, cables expuestos e integración orgánica del producto.',
    architectureTwistEn:
      're-engineered with split cantilevered composite fairing panels, floating sculpted armor shrouds, and deliberate open CNC mechanical channels exposing braided hydraulic hoses and precision suspension linkages',
    productIntegrationEn:
      'sculpting the outer armor pods, circular wheel-hub acoustic housings, structural arch/frame rails, and recessed dorsal control deck directly from the Sony product’s industrial silhouette, colors, and tactile hardware',
  },
  {
    index: 1,
    labelEs: 'Cuña Cassette-Futurism Facetada',
    summaryEs: 'Geometría angular 80s-futurista con bahías mecánicas empotradas y mandos físicos del producto.',
    architectureTwistEn:
      'redesigned into an angular Japanese cassette-futurism faceted wedge architecture with crisp beveled panel breaks, recessed side mechanical inspection bays, bolted intake louvers, and aggressive low-slung proportions',
    productIntegrationEn:
      'translating the Sony product’s signature perforated speaker grilles, stepped adjustment sliders, physical switches, brushed metallic trims, and predominant color blocking into the vehicle’s body shell and side nacelles',
  },
  {
    index: 2,
    labelEs: 'Monocasco Aerodinámico + Turbinas Acústicas',
    summaryEs: 'Fuselaje esculpido fluido con ruedas turbina e interfaz integrada inspirada en el hardware Sony.',
    architectureTwistEn:
      'evolved into a sleek continuous sculptural aerodynamic fuselage with deep recessed side air-channels, taut flush seams, cantilevered tail assembly, and dramatic custom-shrouded wheel or thruster drums',
    productIntegrationEn:
      're-imagining the Sony product’s acoustic chamber geometry, metallic headband/chassis curves, micro-perforated vents, and primary/accent color split as integral load-bearing bodywork and illuminated telemetry hardware',
  },
  {
    index: 3,
    labelEs: 'Chasis Tubular Largo + Cápsulas Modulares',
    summaryEs: 'Distancia entre ejes extendida, espina mecánica visible y cápsulas modulares del producto.',
    architectureTwistEn:
      'stretched into a radical low-gravity long-wheelbase R&D testbed chassis with an exposed structural central spine, bolted modular hardware pods, external coilover dampers, and industrial stencil markings',
    productIntegrationEn:
      'adapting the Sony product’s iconic casing finishes, metallic bands, tactile rotary controls, and distinctive accent color zones into bolted side battery/acoustic modules and custom machined wheel discs',
  },
  {
    index: 4,
    labelEs: 'Blindaje Bicolor + Ruedas Orbitales',
    summaryEs: 'Capas dobles de blindaje bicolor siguiendo el contraste exacto del producto y mecánica CNC.',
    architectureTwistEn:
      're-architected with overlapping dual-layer industrial composite shells, cut-away wheel arches revealing CNC caliper/hub assemblies, dramatic recessed LED light blades, and raw technical fasteners',
    productIntegrationEn:
      'mapping the Sony product’s exact two-tone primary and accent palette across the layered outer/inner shells while embedding its tactile dials, grilles, and crisp metallic typography into the flanks and cockpit',
  },
  {
    index: 5,
    labelEs: 'Prototipo Experimental Desnudo + Hardware R&D',
    summaryEs: 'Equilibrio crudo de taller entre cubiertas blindadas del producto y cableado/hidráulica visible.',
    architectureTwistEn:
      'stripped and rebuilt as a raw experimental Neo-Tokyo R&D workshop prototype balancing precision-molded partial armor shells with dense exposed wiring harnesses, anodized cooling fins, and CNC subframes',
    productIntegrationEn:
      'transforming the Sony product’s materials, dominant finishes, perforated metal plates, and iconic structural hardware motifs into the vehicle’s central control core, fairing shields, and wheel/intake shrouds',
  },
];

export const TECH_VEHICLE_SUBTLE_VARIATION_POOL: readonly Omit<
  TechVehicleVariationDirective,
  'id'
>[] = [
  {
    index: 0,
    labelEs: 'Evolución Sutil · Carenado y Tanque Esculpidos',
    summaryEs: 'Mantiene la silueta reconocible de tu referencia con líneas más afiladas, nuevos cortes de panel y detalles CNC sin copiarla igual.',
    architectureTwistEn:
      'preserving the recognizable overall stance, wheelbase, and motorcycle posture of the reference while introducing tasteful, subtle evolutionary variations — slightly re-contoured fuel-tank shoulders, sharper recessed panel seam breaks, custom machined CNC triple-clamp and fork brackets, a sleeker minimalist tail cowl, and refined aerodynamic vents so it reads as an evolved custom prototype rather than a 1:1 copy',
    productIntegrationEn:
      'translating the Sony product’s predominant color palette, brushed metallic trims, perforated acoustic grilles, and tactile controls cleanly onto the subtly re-sculpted panels and hardware',
  },
  {
    index: 1,
    labelEs: 'Evolución Sutil · Faro Integrado y Subchasis Técnico',
    summaryEs: 'Conserva las proporciones originales con cambios discretos en el faro, tapas laterales ventiladas y anclajes metálicos.',
    architectureTwistEn:
      'retaining the core silhouette and balanced proportions of the reference while subtly evolving key industrial details — a redesigned flush LED headlight housing, slightly reshaped side intake plates with micro-perforated vents, upgraded exposed braided hydraulic lines, and a subtly stepped solo seat profile so it stays faithful yet unmistakably distinct from the original photo',
    productIntegrationEn:
      'embedding the Sony product’s exact primary and accent color split, signature circular hardware housing, metallic finish, and crisp embossed branding seamlessly into the subtly updated fairing and cockpit',
  },
  {
    index: 2,
    labelEs: 'Evolución Sutil · Chasis Refinado y Ergonomía Hi-Tech',
    summaryEs: 'Respeta la base original añadiendo variaciones sutiles en la quilla, anclaje de suspensión y consola superior.',
    architectureTwistEn:
      'keeping the donor reference’s recognizable frame silhouette and riding geometry while introducing clean subtle variations — re-angled lower fairing skirts, precision CNC-milled rear-set brackets, slightly revised tank-to-seat curvature, recessed titanium fasteners, and crisp technical stenciling so the bike feels like a next-generation R&D revision rather than an identical duplicate',
    productIntegrationEn:
      'harmonizing the Sony product’s dominant material textures, metallic headband/frame curves, tactile switches, and signature accent details across the subtly refined body surfaces',
  },
  {
    index: 3,
    labelEs: 'Evolución Sutil · Paneles Bicolor y Detalles Acústicos',
    summaryEs: 'Variación moderada con paneles divididos sutilmente, rejillas acústicas integradas y terminaciones R&D.',
    architectureTwistEn:
      'maintaining the familiar overall geometry and proportions of the reference while applying disciplined subtle variations — split two-tone panel joinery along the flanks, gently tweaked front fender/fork shroud geometry, upgraded radial brake hardware, and neatly routed diagnostic cabling so it clearly evolves beyond the original image without losing its identity',
    productIntegrationEn:
      'mapping the Sony product’s authentic dominant colors, perforated metal acoustic textures, foam/elastomer accent trim, and crisp embossed typography onto the subtly modified bodywork',
  },
];

let variationRollCounter = 0;

export function rollTechVehicleVariation(
  previousId?: string | null,
  now: number = Date.now()
): TechVehicleVariationDirective {
  variationRollCounter += 1;
  const prevIdx = previousId
    ? Number(previousId.split('__')[1])
    : -1;
  const candidateIndices = TECH_VEHICLE_VARIATION_POOL.map((_, i) => i).filter(
    (i) => i !== prevIdx
  );
  const pickIdx =
    candidateIndices[
      Math.abs((now + variationRollCounter * 31) % candidateIndices.length)
    ] ?? 0;
  const preset = TECH_VEHICLE_VARIATION_POOL[pickIdx];
  return {
    ...preset,
    id: `tv_var__${preset.index}__${now}_${variationRollCounter}`,
  };
}

export function rollSubtleTechVehicleVariation(
  previousId?: string | null,
  now: number = Date.now()
): TechVehicleVariationDirective {
  variationRollCounter += 1;
  const prevIdx = previousId?.startsWith('tv_svar__')
    ? Number(previousId.split('__')[1])
    : -1;
  const candidateIndices = TECH_VEHICLE_SUBTLE_VARIATION_POOL.map((_, i) => i).filter(
    (i) => i !== prevIdx
  );
  const pickIdx =
    candidateIndices[
      Math.abs((now + variationRollCounter * 29) % candidateIndices.length)
    ] ?? 0;
  const preset = TECH_VEHICLE_SUBTLE_VARIATION_POOL[pickIdx];
  return {
    ...preset,
    id: `tv_svar__${preset.index}__${now}_${variationRollCounter}`,
  };
}

/**
 * Returns ALL saved Hi-Tech Vehicle inspiration references in the project alongside
 * the currently active Vehicle Reference, Product/Sony Reference, and promoted Hero 9:16 Reference.
 */
export function getTechVehicleLibraryReferences(project: Project): {
  vehicleRefs: VisualReference[];
  activeVehicleRef: VisualReference | null;
  productRef: VisualReference | null;
  heroRef: VisualReference | null;
} {
  const active = project.references.filter((r) => !r.archived);
  const heroRef =
    active.find((r) => isTechVehicleHeroReference(r)) ?? null;
  const productRef =
    active.find(
      (r) =>
        r.id !== heroRef?.id &&
        (r.category === 'tech_props' ||
          (r.category !== 'master' &&
            r.category !== 'approved_scenes' &&
            /sony|producto|aud[ií]fonos|walkman|cd|hardware|product/i.test(
              `${r.name} ${r.description}`
            )))
    ) ?? null;

  const vehicleRefs = active.filter(
    (r) =>
      r.id !== heroRef?.id &&
      r.id !== productRef?.id &&
      (r.category === 'master' ||
        (r.category !== 'approved_scenes' &&
          /veh[ií]culo|moto|auto|car|bike|rover|nave|craft|donor/i.test(
            `${r.name} ${r.description}`
          )))
  );

  const explicitActive = project.activeTechVehicleRefId
    ? vehicleRefs.find((r) => r.id === project.activeTechVehicleRefId) ?? null
    : null;
  const activeVehicleRef = explicitActive ?? vehicleRefs[0] ?? null;

  return { vehicleRefs, activeVehicleRef, productRef, heroRef };
}

/**
 * Returns the active Vehicle (Slot 1), Product/Sony (Slot 2), and promoted Hero 9:16 references
 * for the simplified Hi-Tech Vehicle Studio UI.
 */
export function getTechVehicleSlotReferences(project: Project): {
  vehicleRef: VisualReference | null;
  productRef: VisualReference | null;
  heroRef: VisualReference | null;
} {
  const { activeVehicleRef, productRef, heroRef } =
    getTechVehicleLibraryReferences(project);
  return { vehicleRef: activeVehicleRef, productRef, heroRef };
}

function neutralizeStaleVehicleColors(text: string): string {
  return text
    .replace(/\bmatte-obsidian\b/gi, 'product-matched finished')
    .replace(/\brecessed copper(?:-metallic)? acoustic\b/gi, 'recessed product-matched acoustic')
    .replace(/\bcopper acoustic perforations\b/gi, 'product-matched acoustic perforations')
    .replace(/\bcrimson-rimmed\b/gi, 'product-accent-rimmed')
    .replace(/\bcrimson anodized\b/gi, 'product-accent anodized');
}

function stripStaleStoryboardAnchors(
  references: VisualReference[]
): { cleanedReferences: VisualReference[]; removedIds: Set<string> } {
  const removedIds = new Set<string>();
  const cleanedReferences = references.filter((r) => {
    const isOldStoryboardAnchor =
      r.category === 'approved_scenes' &&
      (isTechVehicleHeroReference(r) || getTechVehicleStoryboardRefSceneNumber(r) !== null);
    if (isOldStoryboardAnchor) {
      removedIds.add(r.id);
      return false;
    }
    return true;
  });
  return { cleanedReferences, removedIds };
}

/**
 * Appends a new Hi-Tech Vehicle inspiration photo to the project's saved vehicle gallery
 * (preserving previous vehicle inspirations so the user can build a library of favorite hi-tech vehicles!)
 * and immediately activates it as Reference 01 across all 8 scenes in Creative Variation mode.
 */
export function addTechVehicleReference(
  project: Project,
  imageData: { dataUrl: string; fileName: string; name?: string },
  options?: { clearOldStoryboard?: boolean; now?: number }
): Project {
  const now = options?.now ?? Date.now();
  const clearOldStoryboard = options?.clearOldStoryboard ?? true;
  const { productRef } = getTechVehicleLibraryReferences(project);
  const { cleanedReferences, removedIds } = stripStaleStoryboardAnchors(project.references);

  const newVehicleRef: VisualReference = {
    id: `ref_tv_vehicle_${now}_${Math.random().toString(36).slice(2, 5)}`,
    category: 'master',
    role: 'architecture',
    name: imageData.name?.trim() || `Referencia Vehicular — ${imageData.fileName}`,
    description:
      'Inspiración vehicular hi-tech (base de estilo, clase y arquitectura para crear variaciones creativas integrando el producto Sony).',
    priority: 5,
    dataUrl: imageData.dataUrl,
    fileName: imageData.fileName,
    mimeType: 'image/jpeg',
    uploadedAt: now,
  };

  const nextReferences = [newVehicleRef, ...cleanedReferences];
  const basePairIds = [
    newVehicleRef.id,
    ...(productRef ? [productRef.id] : []),
  ];

  const variationMode: TechVehicleVariationMode =
    project.techVehicleVariationMode ?? 'creative_variation';
  const variation =
    project.techVehicleVariation ?? rollTechVehicleVariation(null, now);

  const updatedScenes: Scene[] = project.scenes.map((scene) => {
    const nextControls = { ...(scene.referenceControls ?? {}) };
    removedIds.forEach((id) => delete nextControls[id]);
    return {
      ...scene,
      narrativeDescription: neutralizeStaleVehicleColors(scene.narrativeDescription),
      lighting: neutralizeStaleVehicleColors(scene.lighting),
      selectedReferenceIds: basePairIds,
      referenceControls: nextControls,
      generatedPrompt: '',
      isPromptManuallyEdited: false,
      ...(clearOldStoryboard
        ? {
            versions: [],
            activeVersionId: null,
            status: 'draft' as const,
          }
        : {}),
      continuity: {
        ...scene.continuity,
        comparedReferenceId: newVehicleRef.id,
      },
    };
  });

  return {
    ...project,
    productionType: 'tech_vehicle',
    techVehicleMode: 'reference_fusion',
    techVehicleVariationMode: variationMode,
    techVehicleVariation: variation,
    activeTechVehicleRefId: newVehicleRef.id,
    techVehicleFusionProfile: null,
    coverImageUrl: newVehicleRef.dataUrl,
    references: nextReferences,
    scenes: updatedScenes,
    updatedAt: now,
  };
}

/**
 * 1-click switch to a saved Hi-Tech Vehicle inspiration photo from the project's gallery,
 * updating all 8 scenes immediately and clearing stale Hero/Storyboard anchors.
 */
export function selectActiveTechVehicleReference(
  project: Project,
  vehicleRefId: string,
  options?: { clearOldStoryboard?: boolean; now?: number }
): Project {
  const now = options?.now ?? Date.now();
  const clearOldStoryboard = options?.clearOldStoryboard ?? true;
  const { vehicleRefs, productRef } = getTechVehicleLibraryReferences(project);
  const chosen = vehicleRefs.find((r) => r.id === vehicleRefId);
  if (!chosen) return project;

  const { cleanedReferences, removedIds } = stripStaleStoryboardAnchors(project.references);
  const basePairIds = [
    chosen.id,
    ...(productRef ? [productRef.id] : []),
  ];
  const variationMode: TechVehicleVariationMode =
    project.techVehicleVariationMode ?? 'creative_variation';
  const variation =
    project.techVehicleVariation ?? rollTechVehicleVariation(null, now);

  const updatedScenes: Scene[] = project.scenes.map((scene) => {
    const nextControls = { ...(scene.referenceControls ?? {}) };
    removedIds.forEach((id) => delete nextControls[id]);
    return {
      ...scene,
      narrativeDescription: neutralizeStaleVehicleColors(scene.narrativeDescription),
      lighting: neutralizeStaleVehicleColors(scene.lighting),
      selectedReferenceIds: basePairIds,
      referenceControls: nextControls,
      generatedPrompt: '',
      isPromptManuallyEdited: false,
      ...(clearOldStoryboard
        ? {
            versions: [],
            activeVersionId: null,
            status: 'draft' as const,
          }
        : {}),
      continuity: {
        ...scene.continuity,
        comparedReferenceId: chosen.id,
      },
    };
  });

  return {
    ...project,
    productionType: 'tech_vehicle',
    techVehicleMode: 'reference_fusion',
    techVehicleVariationMode: variationMode,
    techVehicleVariation: variation,
    activeTechVehicleRefId: chosen.id,
    techVehicleFusionProfile: null,
    coverImageUrl: chosen.dataUrl,
    references: cleanedReferences,
    scenes: updatedScenes,
    updatedAt: now,
  };
}

/**
 * Removes a single saved Hi-Tech Vehicle inspiration from the gallery and activates the next available one (or Product-only if none remain).
 */
export function removeTechVehicleReference(
  project: Project,
  vehicleRefId: string,
  options?: { now?: number }
): Project {
  const now = options?.now ?? Date.now();
  const { vehicleRefs, productRef } = getTechVehicleLibraryReferences(project);
  const remainingVehicles = vehicleRefs.filter((r) => r.id !== vehicleRefId);
  const nextActive = remainingVehicles[0] ?? null;

  const { cleanedReferences, removedIds } = stripStaleStoryboardAnchors(
    project.references.filter((r) => r.id !== vehicleRefId)
  );
  removedIds.add(vehicleRefId);

  const basePairIds = [
    ...(nextActive ? [nextActive.id] : []),
    ...(productRef ? [productRef.id] : []),
  ];

  const updatedScenes: Scene[] = project.scenes.map((scene) => {
    const nextControls = { ...(scene.referenceControls ?? {}) };
    removedIds.forEach((id) => delete nextControls[id]);
    return {
      ...scene,
      selectedReferenceIds: basePairIds,
      referenceControls: nextControls,
      generatedPrompt: '',
      isPromptManuallyEdited: false,
      versions: [],
      activeVersionId: null,
      status: 'draft' as const,
      continuity: {
        ...scene.continuity,
        comparedReferenceId: nextActive?.id ?? null,
      },
    };
  });

  return {
    ...project,
    activeTechVehicleRefId: nextActive?.id ?? null,
    techVehicleFusionProfile: null,
    coverImageUrl: nextActive?.dataUrl ?? '',
    references: cleanedReferences,
    scenes: updatedScenes,
    updatedAt: now,
  };
}

/**
 * Replaces (or removes when `imageData === null`) either the active Vehicle Reference slot or the Product Reference slot,
 * AND immediately updates ALL 8 scenes so the user never wonders how to refresh the project when testing a new photo!
 *
 * - Replacing `vehicle`: replaces the active vehicle ref, clears stale Hero/Storyboard anchors, resets Scene 01..08
 *   selectedReferenceIds to `[newVehicleRef, productRef]`, and clears stale Storyboard versions if `clearOldStoryboard` is true.
 * - Replacing `product`: updates the Product reference across ALL 8 scenes immediately AND preserves `free_concept` mode if active!
 */
export function replaceTechVehicleSlotReference(
  project: Project,
  slot: 'vehicle' | 'product',
  imageData: { dataUrl: string; fileName: string; name?: string } | null,
  options?: { clearOldStoryboardOnVehicleSwap?: boolean; now?: number }
): Project {
  const now = options?.now ?? Date.now();
  const clearOldStoryboard = options?.clearOldStoryboardOnVehicleSwap ?? true;
  const { activeVehicleRef: oldVehicleRef, productRef: oldProductRef } =
    getTechVehicleLibraryReferences(project);

  const staleIds = new Set<string>();
  let nextReferences = [...project.references];

  if (slot === 'vehicle') {
    // Remove the currently active vehicle ref (or all old master refs when clearing) and stale Storyboard/Hero anchors
    nextReferences = nextReferences.filter((r) => {
      const isOldVehicle = imageData === null
        ? r.id === oldVehicleRef?.id || r.category === 'master'
        : r.id === oldVehicleRef?.id || (!project.activeTechVehicleRefId && r.category === 'master');
      const isOldStoryboardAnchor =
        r.category === 'approved_scenes' &&
        (isTechVehicleHeroReference(r) || getTechVehicleStoryboardRefSceneNumber(r) !== null);
      if (isOldVehicle || isOldStoryboardAnchor) {
        staleIds.add(r.id);
        return false;
      }
      return true;
    });
  } else {
    nextReferences = nextReferences.filter((r) => {
      const isOldProduct = r.id === oldProductRef?.id || r.category === 'tech_props';
      if (isOldProduct) {
        staleIds.add(r.id);
        return false;
      }
      return true;
    });
  }

  let newRef: VisualReference | null = null;
  if (imageData && imageData.dataUrl) {
    newRef =
      slot === 'vehicle'
        ? {
            id: `ref_tv_vehicle_${now}_${Math.random().toString(36).slice(2, 5)}`,
            category: 'master',
            role: 'architecture',
            name: imageData.name?.trim() || `Referencia Vehicular — ${imageData.fileName}`,
            description:
              'Referencia vehicular hi-tech (silueta, postura y estructura base para la fusión/variación en el hangar R&D).',
            priority: 5,
            dataUrl: imageData.dataUrl,
            fileName: imageData.fileName,
            mimeType: 'image/jpeg',
            uploadedAt: now,
          }
        : {
            id: `ref_tv_product_${now}_${Math.random().toString(36).slice(2, 5)}`,
            category: 'tech_props',
            role: 'aesthetic',
            name: imageData.name?.trim() || `Referencia Producto — ${imageData.fileName}`,
            description:
              'Referencia de producto tecnológico (colores predominantes, acabados, carcasas, rejillas acústicas, controles táctiles y marca para integrar físicamente en el vehículo).',
            priority: 5,
            dataUrl: imageData.dataUrl,
            fileName: imageData.fileName,
            mimeType: 'image/jpeg',
            uploadedAt: now,
          };
    nextReferences =
      slot === 'vehicle' ? [newRef, ...nextReferences] : [...nextReferences, newRef];
  }

  const resolvedVehicle =
    slot === 'vehicle' ? newRef : oldVehicleRef && !staleIds.has(oldVehicleRef.id) ? oldVehicleRef : null;
  const resolvedProduct =
    slot === 'product' ? newRef : oldProductRef && !staleIds.has(oldProductRef.id) ? oldProductRef : null;

  const preservedMode: TechVehicleCreationMode =
    slot === 'vehicle'
      ? 'reference_fusion'
      : project.techVehicleMode ?? 'reference_fusion';

  const basePairIds =
    preservedMode === 'free_concept'
      ? [...(resolvedProduct ? [resolvedProduct.id] : [])]
      : [
          ...(resolvedVehicle ? [resolvedVehicle.id] : []),
          ...(resolvedProduct ? [resolvedProduct.id] : []),
        ];

  const updatedScenes: Scene[] = project.scenes.map((scene) => {
    const nextControls = { ...(scene.referenceControls ?? {}) };
    staleIds.forEach((id) => {
      delete nextControls[id];
    });

    if (slot === 'vehicle') {
      return {
        ...scene,
        narrativeDescription: neutralizeStaleVehicleColors(scene.narrativeDescription),
        lighting: neutralizeStaleVehicleColors(scene.lighting),
        selectedReferenceIds: basePairIds,
        referenceControls: nextControls,
        generatedPrompt: '',
        isPromptManuallyEdited: false,
        ...(clearOldStoryboard
          ? {
              versions: [],
              activeVersionId: null,
              status: 'draft' as const,
            }
          : {}),
        continuity: {
          ...scene.continuity,
          comparedReferenceId: resolvedVehicle?.id ?? null,
        },
      };
    }

    const keptIds = scene.selectedReferenceIds.filter((id) => !staleIds.has(id));
    const nextIds = resolvedProduct
      ? keptIds.includes(resolvedProduct.id)
        ? keptIds
        : [...keptIds, resolvedProduct.id]
      : keptIds;

    return {
      ...scene,
      narrativeDescription: neutralizeStaleVehicleColors(scene.narrativeDescription),
      lighting: neutralizeStaleVehicleColors(scene.lighting),
      selectedReferenceIds: nextIds.length > 0 ? nextIds : basePairIds,
      referenceControls: nextControls,
      generatedPrompt: '',
      isPromptManuallyEdited: false,
    };
  });

  const nextProject: Project = {
    ...project,
    productionType: 'tech_vehicle',
    techVehicleMode: preservedMode,
    activeTechVehicleRefId:
      slot === 'vehicle'
        ? resolvedVehicle?.id ?? null
        : project.activeTechVehicleRefId ?? resolvedVehicle?.id ?? null,
    techVehicleFusionProfile: null,
    coverImageUrl:
      slot === 'vehicle'
        ? resolvedVehicle?.dataUrl ?? ''
        : project.coverImageUrl || resolvedVehicle?.dataUrl || '',
    visualDna: {
      ...project.visualDna,
      materialsAndTextures:
        'Predominant bodywork colors, surface finishes, metallic/polymer textures, perforated acoustic grilles, and tactile controls extracted directly from the active Product Reference fused into the futuristic vehicle architecture.',
    },
    references: nextReferences,
    scenes: updatedScenes,
    updatedAt: now,
  };

  if (slot === 'vehicle' && clearOldStoryboard) {
    return nextProject;
  }
  return syncTechVehicleStoryboardContinuity(nextProject, now).updatedProject;
}

/**
 * Updates Creative Variation vs Subtle Variation vs Faithful Morphology mode,
 * optional Front-Wheel Headphone Earcup shroud toggle, custom integration note,
 * or rolls a brand-new variation directive across all 8 scenes in 1 click.
 */
export function applyTechVehicleVariationConfig(
  project: Project,
  options: {
    variationMode?: TechVehicleVariationMode;
    rerollVariation?: boolean;
    frontWheelEarcup?: boolean;
    customFusionNote?: string;
    now?: number;
  }
): Project {
  const now = options.now ?? Date.now();
  const nextMode: TechVehicleVariationMode =
    options.variationMode ?? project.techVehicleVariationMode ?? 'creative_variation';

  let nextVariation: TechVehicleVariationDirective | null =
    project.techVehicleVariation ?? null;

  if (nextMode === 'creative_variation') {
    const needsCreativeRoll =
      options.rerollVariation ||
      !nextVariation ||
      nextVariation.id.startsWith('tv_svar__');
    if (needsCreativeRoll) {
      nextVariation = rollTechVehicleVariation(nextVariation?.id ?? null, now);
    }
  } else if (nextMode === 'subtle_variation') {
    const needsSubtleRoll =
      options.rerollVariation ||
      !nextVariation ||
      !nextVariation.id.startsWith('tv_svar__');
    if (needsSubtleRoll) {
      nextVariation = rollSubtleTechVehicleVariation(nextVariation?.id ?? null, now);
    }
  }

  const nextFrontWheelEarcup =
    options.frontWheelEarcup !== undefined
      ? options.frontWheelEarcup
      : project.techVehicleFrontWheelEarcup ?? false;
  const nextCustomFusionNote =
    options.customFusionNote !== undefined
      ? options.customFusionNote
      : project.techVehicleCustomFusionNote ?? '';

  const updated: Project = {
    ...project,
    techVehicleVariationMode: nextMode,
    techVehicleVariation: nextVariation,
    techVehicleFrontWheelEarcup: nextFrontWheelEarcup,
    techVehicleCustomFusionNote: nextCustomFusionNote,
    scenes: project.scenes.map((scene) => ({
      ...scene,
      generatedPrompt: '',
      isPromptManuallyEdited: false,
    })),
    updatedAt: now,
  };

  if (updated.techVehicleFusionProfile) {
    return applyTechVehicleFusionProfileToProject(
      updated,
      updated.techVehicleFusionProfile,
      now
    );
  }
  return updated;
}

/**
 * Applies a Vision-extracted TechVehicleFusionProfile (Vehicle morphology + Product dominant colors/materials/motifs)
 * directly to the project's Visual DNA, Reference descriptions, and ALL 8 scenes so every prompt reflects
 * 100% of the uploaded Product's real colors & finishes on the uploaded Vehicle's exact silhouette!
 */
export function applyTechVehicleFusionProfileToProject(
  project: Project,
  profile: TechVehicleFusionProfile,
  now: number = Date.now()
): Project {
  const { vehicleRef, productRef } = getTechVehicleSlotReferences(project);
  const safeBrand = profile.productBrandMark?.trim() || 'SONY';

  const validPalette =
    Array.isArray(profile.paletteColors) && profile.paletteColors.length > 0
      ? profile.paletteColors.slice(0, 5).map((sw, idx) => ({
          id: `tv_sync_c_${now}_${idx + 1}`,
          name: sw.name?.trim() || `Color ${idx + 1}`,
          hex: /^#[0-9A-Fa-f]{6}$/.test((sw.hex || '').trim())
            ? sw.hex.trim().toUpperCase()
            : '#8A939E',
          usage: sw.usage?.trim() || (idx === 0 ? 'Carrocería predominante (Producto)' : 'Acabado / detalle'),
        }))
      : project.visualDna.colorPalette;

  const rewriteTextWithProfile = (raw: string): string => {
    let out = raw
      .replace(
        /\b(?:sculpted )?matte-obsidian(?:\s+(?:armor panels|monocoque curves|front cowl|upper tank spine|tail cowl|polymer))?/gi,
        (match) => {
          const tail = match.replace(/^(?:sculpted )?matte-obsidian\s*/i, '').trim();
          return tail ? `${profile.productDominantColorEn} ${tail}` : profile.productDominantColorEn;
        }
      )
      .replace(/\bproduct-matched finished\b/gi, profile.productDominantColorEn)
      .replace(
        /\brecessed (?:copper(?:-metallic)?|product-matched) acoustic(?:\s+(?:vents|micro-grilles|perforations))?/gi,
        `recessed ${profile.productHardwareMotifsEn}`
      )
      .replace(/\bcopper acoustic perforations\b/gi, profile.productHardwareMotifsEn)
      .replace(/\b(?:crimson-rimmed|product-accent-rimmed)\b/gi, 'product-color-accented')
      .replace(/\b(?:crimson anodized|product-accent anodized)\b/gi, 'product-color anodized');

    if (profile.hasExposedMechanics) {
      out = out
        .replace(
          /100% fully enclosed ultra-hi-tech Neo-Tokyo \/ Syd Mead aerodynamic monocoque concept motorcycle/gi,
          `radical experimental Neo-Tokyo / Syd Mead concept prototype (${profile.vehicleMorphologyEn})`
        )
        .replace(
          /completely seal the engine, frame, under-seat cavity, and exhaust inside [^.;]+/gi,
          `preserve the radical exposed mechanical core, cables, and chassis layout of Reference 01 while re-skinning all outer fairing panels, brackets, and wheel hardware in ${profile.productDominantColorEn} and ${profile.productMaterialsEn}`
        )
        .replace(/\bmonolithic bullet-nose aero fairing\b/gi, `distinctive front architecture (${profile.vehicleMorphologyEn})`);
    } else {
      out = out.replace(
        /\bmonolithic bullet-nose aero fairing\b/gi,
        `sculpted front aero architecture matching Reference 01 (${profile.vehicleMorphologyEn})`
      );
    }

    return out;
  };

  const nextReferences = project.references.map((ref) => {
    if (vehicleRef && ref.id === vehicleRef.id) {
      return {
        ...ref,
        description: `Morfología vehicular (ignorar color original): ${profile.vehicleSummaryEs}. ${profile.vehicleMorphologyEn}`,
      };
    }
    if (productRef && ref.id === productRef.id) {
      return {
        ...ref,
        description: `Color predominante y hardware (${safeBrand}): ${profile.productNameEs}. ${profile.productDominantColorEn}; ${profile.productMaterialsEn}; ${profile.productHardwareMotifsEn}`,
      };
    }
    return ref;
  });

  const nextScenes = project.scenes.map((scene) => {
    let nextNeg = scene.negativeInstructions;
    if (profile.hasExposedMechanics) {
      nextNeg = nextNeg
        .replace(/,?\s*no exposed engine block(?: or open tubular frame gaps)?/gi, '')
        .replace(/,?\s*no open gap under the seat/gi, '')
        .replace(/,?\s*no exposed conventional exhaust pipe/gi, '')
        .replace(/^,\s*/, '')
        .trim();
    }

    const isCreativeVariation = project.techVehicleVariationMode === 'creative_variation';
    const isSubtleVariation = project.techVehicleVariationMode === 'subtle_variation';
    const variation = project.techVehicleVariation ?? null;
    const isProductOnly = !vehicleRef && Boolean(productRef);
    const frontWheelEarcupClause = project.techVehicleFrontWheelEarcup
      ? ` — with the FRONT WHEEL specifically enclosed/covered by a custom-scaled industrial aerodynamic hub fairing physically sculpted from ONE OF THE HEADPHONE EARCUPS of ${isProductOnly ? 'Reference 01' : 'Reference 02'} (featuring its circular metallic/polymer earcup shell, perforated speaker grille, colored cushion/accent rim, and crisp embossed ${safeBrand} badge mounted over the front axle, while keeping the rear wheel naturally faithful to the chassis)`
      : '';

    const updatedNarrative =
      scene.number === 1
        ? isProductOnly
          ? `Hyper-realistic editorial low-three-quarter full-body hero photograph of an original futuristic hi-tech prototype vehicle engineered directly from Reference 01 (${profile.productNameEs}): shaped around ${profile.vehicleMorphologyEn}${variation ? `, ${variation.architectureTwistEn}` : ''}${frontWheelEarcupClause}, finished 100% in Reference 01's predominant color palette (${profile.productDominantColorEn}), surface materials (${profile.productMaterialsEn}), hardware motifs (${profile.productHardwareMotifsEn}), and crisp ${safeBrand} markings — standing completely alone inside an empty clean bright white industrial R&D workshop hangar (ZERO other vehicles in the background) on a smooth semi-gloss light-gray sealed epoxy floor with faint yellow safety line and overhead linear LED bay lights.`
          : isSubtleVariation
            ? `Hyper-realistic editorial low-three-quarter full-body hero photograph of a SUBTLE HI-TECH EVOLUTION inspired by Reference 01 (${profile.vehicleMorphologyEn}) — keeping the recognizable proportions and stance while introducing tasteful, subtle panel/headlight/tank/bracket variations so it is NOT an exact 1:1 copy${variation ? ` (${variation.architectureTwistEn})` : ''}${frontWheelEarcupClause}, finished 100% in Reference 02 (${profile.productNameEs})'s predominant color palette (${profile.productDominantColorEn}), materials (${profile.productMaterialsEn}), hardware motifs (${profile.productHardwareMotifsEn}), and crisp ${safeBrand} markings — standing completely alone inside an empty clean bright white industrial R&D workshop hangar (ZERO other vehicles in the background) on a smooth semi-gloss light-gray sealed epoxy floor with faint yellow safety line and overhead linear LED bay lights.`
            : isCreativeVariation
              ? `Hyper-realistic editorial low-three-quarter full-body hero photograph of a FRESH HI-TECH DESIGN VARIATION inspired by Reference 01 (${profile.vehicleMorphologyEn}) — NOT an exact 1:1 clone, deliberately reshaped${variation ? ` (${variation.architectureTwistEn})` : ''}${frontWheelEarcupClause} to physically integrate Reference 02 (${profile.productNameEs})'s predominant color palette (${profile.productDominantColorEn}), materials (${profile.productMaterialsEn}), hardware motifs (${profile.productHardwareMotifsEn}), and crisp ${safeBrand} markings — standing completely alone inside an empty clean bright white industrial R&D workshop hangar (ZERO other vehicles in the background) on a smooth semi-gloss light-gray sealed epoxy floor with faint yellow safety line and overhead linear LED bay lights.`
              : `Hyper-realistic editorial low-three-quarter full-body hero photograph preserving 100% of Reference 01's exact vehicle morphology (${profile.vehicleMorphologyEn})${frontWheelEarcupClause} while completely re-skinning all bodywork, wheel hardware, and controls in Reference 02's predominant color palette (${profile.productDominantColorEn}), materials (${profile.productMaterialsEn}), hardware motifs (${profile.productHardwareMotifsEn}), and crisp ${safeBrand} markings — standing completely alone inside an empty clean bright white industrial R&D workshop hangar (ZERO other vehicles in the background) on a smooth semi-gloss light-gray sealed epoxy floor with faint yellow safety line and overhead linear LED bay lights.`
        : rewriteTextWithProfile(scene.narrativeDescription);

    return {
      ...scene,
      narrativeDescription: updatedNarrative,
      lighting: rewriteTextWithProfile(scene.lighting),
      negativeInstructions: nextNeg,
      generatedPrompt: '',
      isPromptManuallyEdited: false,
    };
  });

  let nextRestrictions = project.visualDna.visualRestrictions;
  if (profile.hasExposedMechanics) {
    nextRestrictions = nextRestrictions
      .replace(/,?\s*no exposed engine block(?: or open tubular frame gaps)?/gi, '')
      .replace(/^,\s*/, '')
      .trim();
  }

  const canonicalProductName = resolveTechVehicleSonyProductName(project.name);
  const syncedVisualDna = applySonyProductNameToTechVehicleVisualDna(
    {
      ...project.visualDna,
      characterDesign: !vehicleRef
        ? `Original futuristic hi-tech prototype engineered around the Sony product "${canonicalProductName}" (${profile.vehicleMorphologyEn}) finished 100% in ${profile.productDominantColorEn}, ${profile.productMaterialsEn}, and ${safeBrand} hardware motifs (${profile.productHardwareMotifsEn}).`
        : project.techVehicleVariationMode === 'subtle_variation'
          ? `Subtle hi-tech prototype evolution of Reference 01 (${profile.vehicleMorphologyEn}) with refined panel/hardware variations (not a 1:1 copy)${project.techVehicleFrontWheelEarcup ? ' and the front wheel covered by one of the headphone earcups from Reference 02' : ''}, finished in 100% Reference 02 ("${canonicalProductName}") predominant colors (${profile.productDominantColorEn}), surface materials (${profile.productMaterialsEn}), and ${safeBrand} hardware motifs (${profile.productHardwareMotifsEn}).`
          : project.techVehicleVariationMode === 'creative_variation'
            ? `Creative hi-tech vehicle variation inspired by Reference 01 (${profile.vehicleMorphologyEn}), reshaped to seamlessly integrate 100% Reference 02 ("${canonicalProductName}") predominant colors (${profile.productDominantColorEn}), surface materials (${profile.productMaterialsEn}), and ${safeBrand} hardware motifs (${profile.productHardwareMotifsEn}).`
            : `Vehicle morphology from Reference 01 (${profile.vehicleMorphologyEn}) re-engineered in 100% Reference 02 ("${canonicalProductName}") predominant colors (${profile.productDominantColorEn}), surface materials (${profile.productMaterialsEn}), and ${safeBrand} hardware motifs (${profile.productHardwareMotifsEn}).`,
      materialsAndTextures: `${profile.productDominantColorEn}; ${profile.productMaterialsEn}; ${profile.productHardwareMotifsEn}`,
      colorPalette: validPalette,
      visualRestrictions: nextRestrictions,
    },
    project.name
  );

  return {
    ...project,
    techVehicleFusionProfile: {
      ...profile,
      productNameEs: canonicalProductName,
      vehicleRefId: vehicleRef?.id ?? null,
      productRefId: productRef?.id ?? null,
      analyzedAt: now,
    },
    visualDna: syncedVisualDna,
    references: nextReferences,
    scenes: nextScenes,
    updatedAt: now,
  };
}

/**
 * 1-click orchestrator for the simplified Hi-Tech Studio:
 * - Updates creation mode (`reference_fusion` vs `free_concept`) and vehicle subtype (`motorcycle`, `car`, `rover`, `hyper_pod`, `flying_craft`, `random`)
 * - In `free_concept` mode: invents or locks a rich `techVehicleConcept` blueprint (rolling a fresh distinct vehicle whenever `rerollConcept` is true), aligns Visual DNA palette/materials, and cleanly strips raw vehicle donor references so zero-reference invention works cleanly!
 * - In `reference_fusion` mode: binds `[vehicleRef, productRef]` strictly and updates all 8 scenes!
 */
export function applyTechVehicleStudioConfig(
  project: Project,
  options: {
    mode: TechVehicleCreationMode;
    subtype: TechVehicleSubtype;
    rerollConcept?: boolean;
    clearStoryboard?: boolean;
    now?: number;
  }
): Project {
  const now = options.now ?? Date.now();
  const mode = options.mode;
  const subtype = options.subtype;

  let conceptSpec: TechVehicleConceptSpec | null =
    mode === 'free_concept' ? project.techVehicleConcept ?? null : null;

  if (mode === 'free_concept') {
    const subtypeChanged =
      conceptSpec &&
      subtype !== 'random' &&
      conceptSpec.resolvedSubtype !== subtype;
    if (!conceptSpec || options.rerollConcept || subtypeChanged) {
      conceptSpec = rollRandomTechVehicleConcept(subtype, conceptSpec?.id ?? null, now);
    }
  }

  const effectiveSubtype: ConcreteTechVehicleSubtype =
    subtype === 'random'
      ? conceptSpec?.resolvedSubtype ?? 'motorcycle'
      : subtype;

  const baseProject: Project = options.clearStoryboard
    ? {
        ...project,
        coverImageUrl: '',
        scenes: project.scenes.map((s) => ({
          ...s,
          versions: [],
          activeVersionId: null,
          status: 'draft' as const,
        })),
      }
    : project;

  // Rebuild all 8 scenes with the exact concrete archetype template
  const templateBuilt = applyTechVehicleMasterTemplateToProject(
    {
      ...baseProject,
      techVehicleMode: mode,
      techVehicleConcept: conceptSpec,
    },
    effectiveSubtype,
    now
  );

  const { vehicleRef, productRef } = getTechVehicleSlotReferences(templateBuilt);

  const finalScenes: Scene[] = templateBuilt.scenes.map((scene) => {
    const hasLoadedStoryboard = scene.versions.length > 0;
    let selectedReferenceIds = scene.selectedReferenceIds;

    if (mode === 'free_concept') {
      // In Free Invention mode: NEVER attach raw donor vehicle references; keep only optional Product ref + Storyboard anchors
      const storyboardIds = selectedReferenceIds.filter((id) => {
        const ref = templateBuilt.references.find((r) => r.id === id);
        return ref?.category === 'approved_scenes';
      });
      selectedReferenceIds = [
        ...storyboardIds,
        ...(productRef && !storyboardIds.includes(productRef.id) ? [productRef.id] : []),
      ];
    } else if (!hasLoadedStoryboard && scene.number === 1) {
      selectedReferenceIds = [
        ...(vehicleRef ? [vehicleRef.id] : []),
        ...(productRef ? [productRef.id] : []),
      ];
    }

    return {
      ...scene,
      selectedReferenceIds,
      generatedPrompt: '',
      isPromptManuallyEdited: false,
    };
  });

  const nextVisualDna: Project['visualDna'] =
    mode === 'free_concept' && conceptSpec
      ? {
          ...templateBuilt.visualDna,
          materialsAndTextures: `${conceptSpec.armorPanelsAndLiveryEn}; ${conceptSpec.exposedMechanicsEn}; ${conceptSpec.propulsionOrWheelsEn}`,
          colorPalette: (conceptSpec.paletteColors ?? []).map((c, idx) => ({
            id: `tv_c_${idx + 1}`,
            name: c.name,
            hex: c.hex,
            usage: idx === 0 ? 'Paneles principales' : idx === 1 ? 'Chasis / mecánica' : 'Hangar / acentos',
          })),
        }
      : templateBuilt.visualDna;

  const finalProject: Project = {
    ...templateBuilt,
    vehicleSubtype: subtype,
    techVehicleMode: mode,
    techVehicleConcept: conceptSpec,
    visualDna: nextVisualDna,
    scenes: finalScenes,
    updatedAt: now,
  };

  return syncTechVehicleStoryboardContinuity(finalProject, now).updatedProject;
}
