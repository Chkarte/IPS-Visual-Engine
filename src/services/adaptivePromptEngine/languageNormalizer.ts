import {
  LanguageNormalizationMapping,
  LanguageNormalizationWarning,
} from './types';

/**
 * Curated local bilingual Spanish -> English cinematic, material, color, lighting,
 * optics, and composition lexicon (APE 1.2 Section 6).
 * Ordered longest-first at runtime so compound expressions normalize cleanly.
 * Limitation: heuristic vocabulary mapping — unfamiliar Spanish terms are preserved
 * and flagged with a non-destructive warning rather than invented.
 */
const SPANISH_TO_ENGLISH_PHRASES: [string, string][] = [
  // APE 1.3.0 Optical, focal length, depth of field & camera technical terms
  ['muy reducida (f/1.4 — bokeh suave)', 'very shallow depth of field (f/1.4), soft background blur'],
  ['muy reducida (f/1.4)', 'very shallow depth of field (f/1.4)'],
  ['muy reducida (f/2.8)', 'shallow depth of field (f/2.8)'],
  ['muy reducida (f/2.0)', 'shallow depth of field (f/2.0)'],
  ['reducida cinematográfica (f/2.0)', 'shallow depth of field (f/2.0)'],
  ['reducida cinematografica (f/2.0)', 'shallow depth of field (f/2.0)'],
  ['equilibrada (f/4.0)', 'moderate depth of field (f/4.0)'],
  ['moderada (f/4.0)', 'moderate depth of field (f/4.0)'],
  ['moderada (f/4)', 'moderate depth of field (f/4)'],
  ['profunda (f/8.0 — foco extendido)', 'deep focus (f/8.0)'],
  ['profunda (f/8.0)', 'deep focus (f/8.0)'],
  ['profunda (f/8)', 'deep focus (f/8)'],
  ['18mm gran angular', '18mm ultra-wide lens'],
  ['24mm gran angular', '24mm wide-angle lens'],
  ['24mm angular clásico', '24mm wide-angle lens'],
  ['24mm angular clasico', '24mm wide-angle lens'],
  ['35mm narrativo estándar', '35mm standard focal length'],
  ['35mm narrativo estandar', '35mm standard focal length'],
  ['50mm perspectiva natural', '50mm standard focal length'],
  ['50mm estándar', '50mm standard focal length'],
  ['50mm estandar', '50mm standard focal length'],
  ['85mm retrato cinematográfico', '85mm portrait focal length'],
  ['85mm retrato cinematografico', '85mm portrait focal length'],
  ['135mm teleobjetivo compresión', '135mm telephoto lens with strong spatial compression'],
  ['135mm teleobjetivo compresion', '135mm telephoto lens with strong spatial compression'],
  ['200mm teleobjetivo', '200mm telephoto lens'],
  ['gran angular', 'wide-angle lens'],
  ['teleobjetivo', 'telephoto lens'],
  ['muy reducida', 'shallow'],
  ['reducida cinematográfica', 'shallow'],
  ['reducida cinematografica', 'shallow'],
  ['profundidad de campo moderada', 'moderate depth of field'],
  ['profundidad de campo media', 'medium depth of field'],
  ['profundidad de campo equilibrada', 'balanced depth of field'],
  ['profundidad de campo profunda', 'deep focus'],
  ['foco extendido', 'deep focus'],
  ['foco profundo', 'deep focus'],
  ['enfoque selectivo', 'selective focus'],
  ['moderada', 'moderate'],
  ['moderado', 'moderate'],
  ['equilibrada', 'balanced'],
  ['equilibrado', 'balanced'],
  ['reducida', 'shallow'],
  ['reducido', 'shallow'],
  ['a nivel de los ojos', 'eye-level'],
  ['a nivel de ojos', 'eye-level'],
  ['nivel de los ojos', 'eye-level'],
  ['nivel de ojos', 'eye-level'],
  ['altura de los ojos', 'eye-level'],
  ['ojo de gusano', 'worm’s-eye low-angle'],
  ['vista de pájaro', 'bird’s-eye overhead'],
  ['vista de pajaro', 'bird’s-eye overhead'],
  ['plano holandés leve', 'slight Dutch tilt'],
  ['plano holandes leve', 'slight Dutch tilt'],
  ['plano holandés', 'Dutch angle'],
  ['plano holandes', 'Dutch angle'],
  ['plano cenital', 'overhead top-down'],
  ['plano nadir', 'nadir extreme low-angle'],
  ['contrapicado suave', 'subtle low-angle'],
  ['contrapicado leve', 'subtle low-angle'],
  ['contrapicado pronunciado', 'dramatic low-angle'],
  ['picado suave', 'gentle high-angle'],
  ['picado leve', 'gentle high-angle'],
  ['picado pronunciado', 'dramatic high-angle'],
  ['frontal cenital', 'overhead top-down'],
  ['frontal directo', 'straight-on front angle'],
  ['sobre el hombro', 'over-the-shoulder'],
  ['tres cuartos', 'three-quarter'],
  ['perfil lateral', 'side profile'],
  ['pizarra nocturna', 'night slate'],
  ['niebla atlántica', 'Atlantic fog'],
  ['niebla atlantica', 'Atlantic fog'],
  ['caliza erosionada', 'weathered limestone'],
  ['ámbar tungsteno', 'amber tungsten'],
  ['ambar tungsteno', 'amber tungsten'],
  ['basalto húmedo', 'damp basalt'],
  ['basalto humedo', 'damp basalt'],
  ['azul celeste lavado', 'washed sky blue'],
  ['ocre solar', 'solar ochre'],
  ['terracota suave', 'soft terracotta'],
  ['tinta sepia', 'sepia ink'],
  // Multi-word colors & materials (exact examples & broad cinematic equivalents)
  ['marfil mineral', 'mineral ivory'],
  ['marfil envejecido', 'weathered ivory'],
  ['marfil desgastado', 'weathered ivory'],
  ['marfil oscuro', 'dark ivory'],
  ['marfil cálido', 'warm ivory'],
  ['marfil calido', 'warm ivory'],
  ['marfil antiguo', 'antique ivory'],
  ['marfil pálido', 'pale ivory'],
  ['marfil palido', 'pale ivory'],
  ['topo oscuro', 'dark taupe'],
  ['topo claro', 'light taupe'],
  ['topo apagado', 'muted taupe'],
  ['topo cálido', 'warm taupe'],
  ['topo calido', 'warm taupe'],
  ['topo frío', 'cool taupe'],
  ['topo frio', 'cool taupe'],
  ['gris topo', 'taupe grey'],
  ['marrón topo', 'taupe brown'],
  ['marron topo', 'taupe brown'],
  ['color topo', 'taupe'],
  ['arena desaturada', 'desaturated sand'],
  ['arena oscura', 'dark sand'],
  ['arena clara', 'light sand'],
  ['arena pálida', 'pale sand'],
  ['arena palida', 'pale sand'],
  ['arena cálida', 'warm sand'],
  ['arena calida', 'warm sand'],
  ['piedra erosionada', 'weathered stone'],
  ['piedra desgastada', 'weathered stone'],
  ['piedra húmeda', 'wet stone'],
  ['piedra humeda', 'wet stone'],
  ['piedra oscura', 'dark stone'],
  ['piedra clara', 'light stone'],
  ['piedra antigua', 'ancient stone'],
  ['piedra cálida', 'warm stone'],
  ['piedra calida', 'warm stone'],
  ['piedra caliza', 'limestone'],
  ['piedra arenisca', 'sandstone'],
  ['gris atmosférico', 'atmospheric grey'],
  ['gris atmosferico', 'atmospheric grey'],
  ['gris pizarra', 'slate grey'],
  ['gris oscuro', 'dark grey'],
  ['gris claro', 'light grey'],
  ['gris cálido', 'warm grey'],
  ['gris calido', 'warm grey'],
  ['gris frío', 'cool grey'],
  ['gris frio', 'cool grey'],
  ['gris ceniza', 'ash grey'],
  ['gris piedra', 'stone grey'],
  ['gris humo', 'smoke grey'],
  ['azul pizarra', 'slate blue'],
  ['azul oscuro', 'dark blue'],
  ['azul claro', 'light blue'],
  ['azul profundo', 'deep blue'],
  ['azul noche', 'midnight blue'],
  ['azul acero', 'steel blue'],
  ['azul grisáceo', 'greyish blue'],
  ['azul grisaceo', 'greyish blue'],
  ['verde oscuro', 'dark green'],
  ['verde oliva', 'olive green'],
  ['verde musgo', 'moss green'],
  ['verde salvia', 'sage green'],
  ['rojo oscuro', 'dark red'],
  ['rojo óxido', 'rust red'],
  ['rojo oxido', 'rust red'],
  ['beige oscuro', 'dark beige'],
  ['beige claro', 'light beige'],
  ['beige cálido', 'warm beige'],
  ['beige calido', 'warm beige'],
  ['beige arena', 'sand beige'],
  ['beige natural', 'natural beige'],
  ['beige desgastado', 'weathered beige'],
  ['marrón oscuro', 'dark brown'],
  ['marron oscuro', 'dark brown'],
  ['marrón claro', 'light brown'],
  ['marron claro', 'light brown'],
  ['marrón tierra', 'earth brown'],
  ['marron tierra', 'earth brown'],
  ['terracota oscuro', 'dark terracotta'],
  ['terracota apagado', 'muted terracotta'],
  ['carbón mate', 'matte charcoal'],
  ['carbon mate', 'matte charcoal'],
  ['negro carbón', 'charcoal black'],
  ['negro carbon', 'charcoal black'],
  ['negro profundo', 'deep black'],
  ['negro apagado', 'muted black'],
  ['negro mate', 'matte black'],
  ['negro obsidiana', 'obsidian black'],
  ['blanco hueso', 'bone white'],
  ['blanco roto', 'off-white'],
  ['blanco cálido', 'warm white'],
  ['blanco calido', 'warm white'],
  ['hueso antiguo', 'aged bone'],
  ['hueso oscuro', 'dark bone'],
  ['bronce envejecido', 'aged bronze'],
  ['bronce mate', 'matte bronze'],
  ['bronce oxidado', 'oxidized bronze'],
  ['bronce oscuro', 'dark bronze'],
  ['cobre oxidado', 'oxidized copper'],
  ['cobre envejecido', 'aged copper'],
  ['hierro forjado', 'wrought iron'],
  ['hierro oxidado', 'rusted iron'],
  ['latón oxidado', 'oxidized brass'],
  ['laton oxidado', 'oxidized brass'],
  ['oro envejecido', 'aged gold'],
  ['dorado antiguo', 'antique gold'],
  ['dorado apagado', 'muted gold'],
  ['ocre apagado', 'muted ochre'],
  ['ocre cálido', 'warm ochre'],
  ['ocre calido', 'warm ochre'],
  ['ocre oscuro', 'dark ochre'],
  ['ocre claro', 'light ochre'],
  ['ocre pálido', 'pale ochre'],
  ['ocre palido', 'pale ochre'],
  ['ocre seco', 'dry ochre'],
  ['ocre vela', 'candlelight ochre'],
  ['nieve fría', 'cold snow'],
  ['nieve fria', 'cold snow'],
  ['slate nocturna', 'nocturnal slate'],
  ['fog atlántica', 'Atlantic fog'],
  ['fog atlantica', 'Atlantic fog'],
  ['basalto húmedo', 'damp basalt'],
  ['basalto humedo', 'damp basalt'],
  ['sombra umbra', 'deep umber shadow'],
  ['sombra grafito', 'graphite shadow'],
  ['sombra oscura', 'dark shadow'],
  ['sombra fría', 'cool shadow'],
  ['sombra fria', 'cool shadow'],
  ['sombra cálida', 'warm shadow'],
  ['sombra calida', 'warm shadow'],
  ['travertino claro', 'light travertine'],
  ['arena mineral', 'mineral sand'],
  ['cielo pálido', 'pale sky'],
  ['cielo palido', 'pale sky'],
  ['carmesí antiguo', 'antique crimson'],
  ['carmesi antiguo', 'antique crimson'],
  ['lino crudo', 'raw linen'],
  ['lino natural', 'natural linen'],
  ['azul prusia', 'Prussian blue'],
  ['tonos terrosos', 'earthy tones'],
  ['tonos tierra', 'earthy tones'],
  ['tonos medios', 'midtones'],
  ['altas luces', 'highlights'],
  ['sombras profundas', 'deep shadows'],
  ['luz difusa', 'diffused light'],
  ['luz natural', 'natural light'],
  ['luz direccional', 'directional light'],
  ['luz cálida', 'warm light'],
  ['luz calida', 'warm light'],
  ['luz fría', 'cool light'],
  ['luz fria', 'cool light'],
  ['luz crepuscular', 'twilight lighting'],
  ['luz de vela', 'candlelight'],
  ['hora azul', 'blue-hour twilight'],
  ['cielo cubierto', 'overcast sky'],
  ['baja saturación', 'low saturation'],
  ['baja saturacion', 'low saturation'],
  ['saturación contenida', 'restrained saturation'],
  ['saturacion contenida', 'restrained saturation'],
  ['saturación baja', 'low saturation'],
  ['saturacion baja', 'low saturation'],
  ['contraste suave', 'soft contrast'],
  ['contraste fílmico', 'filmic contrast'],
  ['contraste filmico', 'filmic contrast'],
  ['contraste alto', 'high contrast'],
  ['grano fílmico', 'film grain'],
  ['grano filmico', 'film grain'],
  ['grano orgánico', 'organic film grain'],
  ['grano organico', 'organic film grain'],
  ['suavidad óptica', 'optical softness'],
  ['suavidad optica', 'optical softness'],
  ['profundidad de campo reducida', 'shallow depth of field'],
  ['profundidad de campo', 'depth of field'],
  ['desenfoque suave', 'soft background blur'],
  ['fondo desenfocado', 'softly blurred background'],
  ['sin neones', 'no neon'],
  ['sin texto', 'no text'],
  ['sin marcas de agua', 'no watermarks'],
  ['sin retoque', 'unretouched'],
  ['sin brillo plástico', 'no glossy plastic sheen'],
  ['sin aspecto cgi', 'no CGI sheen'],
  ['muros principales', 'primary walls'],
  ['sombras arquitectónicas', 'architectural shadows'],
  ['sombras arquitectonicas', 'architectural shadows'],
  ['horizonte superior', 'upper horizon'],
  ['detalles metálicos', 'metallic details'],
  ['detalles metalicos', 'metallic details'],
  ['fondos en penumbra', 'dim shadowed backgrounds'],
  ['acento textil', 'textile accent'],
  ['acento principal', 'primary accent'],
  ['puntos focales', 'focal points'],
  ['balance general', 'overall balance'],
  ['base neutra', 'neutral base'],
  ['tono medio', 'midtone'],
  ['cuellos y reflejos', 'collars and highlights'],
  ['luz directa cálida', 'warm direct light'],
  ['luz fría de ventana', 'cool window light'],
  ['lana gruesa', 'heavy wool'],
  ['lona encerada', 'waxed canvas'],
  ['madera envejecida', 'aged wood'],
  ['madera desgastada', 'weathered wood'],
  ['acero oxidado', 'oxidized steel'],
  ['bruma marina', 'coastal mist'],
  ['niebla densa', 'dense fog'],
  ['polvo en suspensión', 'suspended dust'],
  ['polvo en suspension', 'suspended dust'],
  ['atmósfera seca', 'dry atmosphere'],
  ['atmosfera seca', 'dry atmosphere'],
  ['aire seco', 'dry air'],
  ['ciencia ficción arqueológica', 'archaeological science fiction'],
  ['ciencia ficcion arqueologica', 'archaeological science fiction'],
  ['misterio existencial', 'existential mystery'],
  ['atmósfera contemplativa', 'contemplative atmosphere'],
  ['atmosfera contemplativa', 'contemplative atmosphere'],
  ['presencia silenciosa', 'silent presence'],
  ['presencia enigmática', 'enigmatic presence'],
  ['muros de piedra', 'stone walls'],
  ['arquitectura monumental', 'monumental architecture'],
  ['máscara ceremonial', 'ceremonial mask'],
  ['mascara ceremonial', 'ceremonial mask'],
  ['paneles laterales negros', 'black lateral panels'],
  ['ornamentos de bronce', 'bronze ornaments'],
  ['capucha de lino', 'linen hood'],
  ['túnicas en capas', 'layered robes'],
  ['tunicas en capas', 'layered robes'],
  ['hombros superiores', 'upper shoulders'],
  ['primer plano cerrado', 'tight close-up'],
  ['primer plano', 'close-up'],
  ['plano medio corto', 'medium close-up'],
  ['plano medio', 'medium shot'],
  ['plano entero', 'full shot'],
  ['plano general', 'wide shot'],
  ['gran plano general', 'extreme wide shot'],
  ['a la altura de los ojos', 'eye-level'],
  ['contrapicado sutil', 'subtle low-angle'],
  ['contrapicado', 'low-angle'],
  ['picado', 'high-angle'],
  ['cenital', 'overhead'],
  // Single high-frequency Spanish visual descriptors (only unambiguous Spanish forms)
  ['desaturado', 'desaturated'],
  ['desaturada', 'desaturated'],
  ['erosionado', 'weathered'],
  ['erosionada', 'weathered'],
  ['envejecido', 'aged'],
  ['envejecida', 'aged'],
  ['desgastado', 'weathered'],
  ['desgastada', 'weathered'],
  ['atmosférico', 'atmospheric'],
  ['atmosférica', 'atmospheric'],
  ['atmosferico', 'atmospheric'],
  ['atmosferica', 'atmospheric'],
  ['sombras', 'shadows'],
  ['sombra', 'shadow'],
  ['iluminación', 'lighting'],
  ['iluminacion', 'lighting'],
  ['texturas', 'textures'],
  ['textura', 'texture'],
  ['materiales', 'materials'],
  ['vestuario', 'wardrobe'],
  ['máscara', 'mask'],
  ['mascara', 'mask'],
  ['rostro', 'face'],
  ['hombros', 'shoulders'],
  ['cintura', 'waist'],
  ['brazos', 'arms'],
  ['piernas', 'legs'],
  ['arquitectura', 'architecture'],
  ['entorno', 'environment'],
  ['paisaje', 'landscape'],
  ['horizonte', 'horizon'],
  ['niebla', 'fog'],
  ['bruma', 'mist'],
  ['polvo', 'dust'],
  ['humedad', 'moisture'],
  ['lluvia', 'rain'],
  ['piedra', 'stone'],
  ['arena', 'sand'],
  ['marfil', 'ivory'],
  ['bronce', 'bronze'],
  ['latón', 'brass'],
  ['laton', 'brass'],
  ['oro', 'gold'],
  ['plata', 'silver'],
  ['carbón', 'charcoal'],
  ['carbon', 'charcoal'],
  ['pizarra', 'slate'],
  ['basalto', 'basalt'],
  ['caliza', 'limestone'],
  ['arenisca', 'sandstone'],
  ['madera', 'wood'],
  ['lino', 'linen'],
  ['lana', 'wool'],
  ['cuero', 'leather'],
  ['ocre', 'ochre'],
  ['gris', 'grey'],
  ['negro', 'black'],
  ['blanco', 'white'],
  ['cálido', 'warm'],
  ['cálida', 'warm'],
  ['frío', 'cool'],
  ['fría', 'cool'],
  ['suave', 'soft'],
  ['sutil', 'subtle'],
  ['tenue', 'faint'],
  ['oscuro', 'dark'],
  ['oscura', 'dark'],
  ['claro', 'light'],
  ['clara', 'light'],
  ['húmedo', 'damp'],
  ['húmeda', 'damp'],
  ['seco', 'dry'],
  ['seca', 'dry'],
  ['antiguo', 'ancient'],
  ['antigua', 'ancient'],
  ['orgánico', 'organic'],
  ['orgánica', 'organic'],
  ['cinematográfico', 'cinematic'],
  ['cinematográfica', 'cinematic'],
  ['fotográfico', 'photographic'],
  ['fotográfica', 'photographic'],
  ['óptico', 'optical'],
  ['óptica', 'optical'],
  ['contemplativo', 'contemplative'],
  ['contemplativa', 'contemplative'],
  ['enigmático', 'enigmatic'],
  ['enigmática', 'enigmatic'],
  ['silencioso', 'silent'],
  ['silenciosa', 'silent'],
  ['simétrico', 'symmetrical'],
  ['simétrica', 'symmetrical'],
  ['asimétrico', 'asymmetrical'],
  ['asimétrica', 'asymmetrical'],
  ['topo', 'taupe'],
  ['marrón', 'brown'],
  ['marron', 'brown'],
  ['azul', 'blue'],
  ['verde', 'green'],
  ['terracota', 'terracotta'],
  ['arcilla', 'clay'],
  ['ceniza', 'ash'],
  ['cobre', 'copper'],
  ['hierro', 'iron'],
  ['acero', 'steel'],
  ['hueso', 'bone'],
  ['grafito', 'graphite'],
  ['obsidiana', 'obsidian'],
  ['mármol', 'marble'],
  ['marmol', 'marble'],
  ['granito', 'granite'],
  ['apagado', 'muted'],
  ['apagada', 'muted'],
  ['pálido', 'pale'],
  ['pálida', 'pale'],
  ['palido', 'pale'],
  ['palida', 'pale'],
  ['profundo', 'deep'],
  ['profunda', 'deep'],
  ['centrado', 'centered'],
  ['centrada', 'centered'],
];

const SORTED_LEXICON = [...SPANISH_TO_ENGLISH_PHRASES].sort(
  (a, b) => b[0].length - a[0].length
);

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchOriginalCase(original: string, replacement: string): string {
  if (!original) return replacement;
  const first = original[0];
  if (first === first.toUpperCase() && first !== first.toLowerCase()) {
    return replacement[0].toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

/**
 * Spanish indicator words (accented words or unambiguous Spanish function/visual words)
 * used to detect remaining untranslated Spanish content honestly.
 */
const UNTRANSLATED_SPANISH_PATTERN =
  /\b([a-z]*[áéíóúñü][a-z]*|con|para|hacia|desde|sobre|bajo|entre|mientras|durante|donde|mediante|aunque|pero|porque|muy|m[aá]s|sin|del|los|las|una|unos|unas|est[aá]|est[aá]n|tiene|muestra|mantiene|evita|fondo|cielo|muro|muros|pared|paredes|puerta|ventana|escalera|t[uú]nica|capucha|tejido|tela|reflejo|reflejos|brillo|mirada|cuerpo|cabeza|pecho|espalda|manos|ojos|cabello|piel|moderada|moderado|reducida|equilibrada|profunda|nivel)\b/gi;

// Common English/loanwords with accents or shared spellings that must NOT trigger false warnings
const ALLOWED_LOANWORDS = new Set([
  'cliché', 'clichés', 'cliche', 'cliches', 'naïve', 'façade', 'motif',
  'atelier', 'chiaroscuro', 'patina', 'bokeh', 'fresco', 'terracotta',
  'con', 'sin', 'del', 'para', // checked contextually below
]);

export interface LanguageNormalizationResult {
  normalizedText: string;
  mappings: LanguageNormalizationMapping[];
  warning: LanguageNormalizationWarning | null;
}

/**
 * Normalizes Spanish or mixed-language descriptive text to clean English for prompt output
 * while preserving HEX codes, proper names inside quotes, Ref IDs, and numerical specifications.
 * Pure transform: never modifies stored Visual DNA or project data.
 */
export function normalizeToEnglish(
  text: string,
  sourceLabelEs: string,
  options: { preserveProperNames?: string[] } = {}
): LanguageNormalizationResult {
  const input = (text ?? '').trim();
  if (!input) {
    return { normalizedText: '', mappings: [], warning: null };
  }

  // Mask protected tokens (HEX codes, quoted names/titles, Ref IDs, explicit proper names)
  const placeholders: string[] = [];
  const maskToken = (match: string) => {
    const idx = placeholders.length;
    placeholders.push(match);
    return `__IPS_PROTECT_${idx}__`;
  };

  let working = input
    .replace(/#[0-9a-fA-F]{3,6}\b/g, maskToken)
    .replace(/"[^"]+"/g, maskToken)
    .replace(/«[^»]+»/g, maskToken)
    .replace(/(?<![a-zA-Z])'[^']{2,}'(?![a-zA-Z])/g, maskToken)
    .replace(/\b(?:Reference|Ref)\s*#?\d+\b/gi, maskToken);

  if (options.preserveProperNames?.length) {
    for (const name of options.preserveProperNames) {
      const cleanName = name.trim();
      if (cleanName.length >= 3) {
        const rx = new RegExp(`\\b${escapeRegex(cleanName)}\\b`, 'g');
        working = working.replace(rx, maskToken);
      }
    }
  }

  const mappings: LanguageNormalizationMapping[] = [];
  const seenMappings = new Set<string>();

  for (const [es, en] of SORTED_LEXICON) {
    // Use Unicode-aware boundaries so accented letters behave cleanly
    const rx = new RegExp(
      `(?<![\\p{L}\\p{N}_])${escapeRegex(es)}(?![\\p{L}\\p{N}_])`,
      'giu'
    );
    working = working.replace(rx, (matched) => {
      const adapted = matchOriginalCase(matched, en);
      const mapKey = `${matched.toLowerCase()}->${en.toLowerCase()}`;
      if (!seenMappings.has(mapKey)) {
        seenMappings.add(mapKey);
        mappings.push({
          original: matched,
          normalized: adapted,
          sourceLabelEs,
        });
      }
      return adapted;
    });
  }

  // Clean minor Spanish connector residues & post-noun adjective order between already-translated English terms
  if (mappings.length > 0) {
    working = working
      .replace(/(?<=\b[A-Za-z]{3,})\s+y\s+(?=[A-Za-z]{3,}\b)/g, ' and ')
      .replace(/(?<=\b[A-Za-z]{3,})\s+o\s+(?=[A-Za-z]{3,}\b)/g, ' or ')
      .replace(/(?<=\b[A-Za-z]{3,})\s+con\s+(?=[A-Za-z]{3,}\b)/g, ' with ')
      .replace(/(?<=\b[A-Za-z]{3,})\s+sin\s+(?=[A-Za-z]{3,}\b)/g, ' without ')
      .replace(/(?<=\b[A-Za-z]{3,})\s+en\s+(?=[A-Za-z]{3,}\b)/g, ' in ')
      .replace(/(?<=\b[A-Za-z]{3,})\s+de\s+(?=[A-Za-z]{3,}\b)/g, ' of ');

    // Fix Spanish noun-before-adjective residue (e.g., "Taupe dark" -> "Dark taupe", "Clay dark" -> "Dark clay")
    const colorMaterialNouns =
      'taupe|beige|ochre|ivory|sand|stone|grey|gray|blue|green|brown|red|black|white|charcoal|clay|ash|bronze|copper|iron|steel|bone|gold|silver|slate|linen|wool|wood|terracotta|umber|graphite|marble|granite|sandstone|limestone';
    const postAdjs = 'dark|light|warm|cool|muted|pale|deep|matte|weathered|aged|desaturated';
    const postAdjRx = new RegExp(
      `\\b(${colorMaterialNouns})\\s+(${postAdjs})\\b`,
      'gi'
    );
    working = working.replace(postAdjRx, (full, noun: string, adj: string) => {
      const nounStartsUpper = noun[0] === noun[0].toUpperCase() && noun[0] !== noun[0].toLowerCase();
      const fixedAdj = nounStartsUpper
        ? adj[0].toUpperCase() + adj.slice(1).toLowerCase()
        : adj.toLowerCase();
      const fixedNoun = noun.toLowerCase();
      return `${fixedAdj} ${fixedNoun}`;
    });
  }

  // Detect any remaining untranslated Spanish tokens BEFORE restoring masked proper names/quotes
  const residualSet = new Set<string>();
  UNTRANSLATED_SPANISH_PATTERN.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = UNTRANSLATED_SPANISH_PATTERN.exec(working)) !== null) {
    const token = m[0];
    const lower = token.toLowerCase();
    if (ALLOWED_LOANWORDS.has(lower)) continue;
    // Skip short Spanish function words unless accompanied by other Spanish tokens
    if (lower.length <= 3 && !/[áéíóúñ]/.test(lower)) continue;
    residualSet.add(token);
  }

  // Restore protected tokens verbatim and collapse duplicated parentheticals (e.g. "Eye-level (Eye-level)")
  const restored = working
    .replace(/__IPS_PROTECT_(\d+)__/g, (_, idxStr) => {
      return placeholders[Number(idxStr)] ?? '';
    })
    .replace(/\b([A-Za-z][A-Za-z0-9\s-]{2,28})\s*\(\1\)/gi, '$1')
    .replace(/\s+/g, ' ')
    .trim();

  const untranslatedTerms = Array.from(residualSet).slice(0, 8);
  const warning: LanguageNormalizationWarning | null =
    untranslatedTerms.length > 0
      ? {
          id: `lang_warn_${sourceLabelEs.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
          sourceLabelEs,
          untranslatedTerms,
          excerpt: restored.slice(0, 120),
          messageEs: `Se conservaron término(s) en español sin traducción heurística segura en "${sourceLabelEs}": ${untranslatedTerms.join(', ')}. Revisa o redáctalos en inglés si deseas normalización exacta.`,
        }
      : null;

  return {
    normalizedText: restored,
    mappings,
    warning,
  };
}
